import base64
import logging
from io import BytesIO

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Body,
    File,
    Form,
    HTTPException,
    Path,
    Request,
    UploadFile,
)
from fastapi.openapi.utils import get_openapi
from langchain_core.messages import HumanMessage
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from slowapi.util import get_remote_address

from ai_companion.core.auth import verify_token
from ai_companion.database.repository import db
from ai_companion.graph import graph_builder
from ai_companion.graph.utils.chains import (
    generate_chat_session_title,
    normalize_chat_session_title,
)
from ai_companion.models.chat_session import ChatSession
from ai_companion.models.message import Message, MessageContent
from ai_companion.modules.dashboard.service import DashboardService
from ai_companion.modules.image import ImageToText
from ai_companion.modules.knowledge_base.citations import build_knowledge_sources
from ai_companion.modules.speech import SpeechToText, TextToSpeech
from ai_companion.settings import settings

# API boundary handlers intentionally normalize unexpected failures.
# ruff: noqa: BLE001

logger = logging.getLogger(__name__)

# Custom key function (e.g., using JWT)
def get_user_identifier(request: Request):
    auth = request.headers.get("Authorization")
    if auth and auth.startswith("Bearer "):
        token = auth.split(" ")[1]
        return verify_token(token)
    return get_remote_address(request)

# Global module instances
speech_to_text = SpeechToText()
text_to_speech = TextToSpeech()
image_to_text = ImageToText()

# Router for chat API
chat_router = APIRouter()

# OpenAPI Documentation configuration
def custom_openapi():
    if not chat_router.openapi_schema:
        chat_router.openapi_schema = get_openapi(
            title="AI Companion API",
            version="1.0.0",
            description="""
            AI Companion API provides endpoints for managing chat sessions and interactions with an AI assistant.
            The API supports text, audio, and image-based conversations.
            """,
            routes=chat_router.routes,
        )
        # Add authentication if needed
        chat_router.openapi_schema["info"]["x-logo"] = {
            "url": "https://fastapi.tiangolo.com/img/logo-margin/logo-teal.png"
        }
    return chat_router.openapi_schema

chat_router.openapi = custom_openapi

@chat_router.post("/api/chat-sessions",
    response_model=ChatSession,
    summary="Create a new chat session",
    description="Creates a new chat session and returns the session details",
    response_description="The newly created chat session",
    tags=["Chat Sessions"])
async def create_chat_session(request: Request):
    """Create a new chat session"""
    try:
        user_id = request.state.user_id
        session = ChatSession(title="New Chat Session", user_id=user_id)
        stored_session = await db.create_chat_session(session)
        return stored_session
    except Exception as e:
        logger.exception("Error while creating chat session")
        raise HTTPException(status_code=500, detail=str(e))

@chat_router.get("/api/chat-sessions",
    response_model=list[ChatSession],
    summary="Get all chat sessions",
    description="Retrieves all chat sessions for the authenticated user",
    response_description="List of chat sessions",
    tags=["Chat Sessions"])
async def get_chat_sessions(request: Request):
    """Get all chat sessions for the authenticated user"""
    try:
        user_id = request.state.user_id
        sessions = await db.get_chat_sessions(user_id)
        return sessions
    except Exception as e:
        logger.exception("Error retrieving chat sessions")
        raise HTTPException(status_code=500, detail=str(e))

@chat_router.patch("/api/chat-sessions/{session_id}",
    response_model=dict[str, str],
    summary="Update a chat session",
    description="Updates the specified chat session with new data",
    response_description="Success message",
    tags=["Chat Sessions"])
async def update_chat_session(
    request: Request,
    session_id: str = Path(..., description="The ID of the chat session to update"),
    update_data: dict = Body(..., description="Data to update in the chat session")  # noqa: B008
):
    """Update a chat session"""
    try:
        user_id = request.state.user_id
        
        # Get the session first to verify ownership
        session = await db.get_chat_session(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
            
        if session.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to update this chat session")
        
        # Filter out any fields that shouldn't be updated
        allowed_fields = {"title"}
        filtered_data = {k: v for k, v in update_data.items() if k in allowed_fields}
        
        if not filtered_data:
            raise HTTPException(status_code=400, detail="No valid fields to update")
        
        was_updated = await db.update_chat_session(session_id, filtered_data)
        if not was_updated:
            raise HTTPException(status_code=500, detail="Failed to update chat session")
        return {"status": "success", "message": "Chat session updated"}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error updating chat session")
        raise HTTPException(status_code=500, detail=str(e))

@chat_router.delete("/api/chat-sessions/{session_id}",
    response_model=dict[str, str],
    summary="Delete a chat session",
    description="Deletes a chat session and all its associated messages",
    response_description="Success message",
    tags=["Chat Sessions"])
async def delete_chat_session(
    request: Request,
    session_id: str = Path(..., description="The ID of the chat session to delete")
):
    """Delete a chat session and all its messages"""
    try:
        user_id = request.state.user_id
        # Get the session first to verify ownership
        session = await db.get_chat_session(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        
        if session.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this chat session")
            
        was_deleted = await db.delete_chat_session(session_id)
        if not was_deleted:
            raise HTTPException(status_code=500, detail="Failed to delete chat session")
        return {"status": "success", "message": "Chat session deleted"}
    except Exception as e:
        logger.exception("Error deleting chat session")
        raise HTTPException(status_code=500, detail=str(e))

@chat_router.post("/api/chat",
    response_model=dict,
    summary="Send a message to chat",
    description="""Handle chat interactions with support for text, audio, and image inputs.
    Only one of message, audio, or image should be provided at a time.""",
    response_description="The assistant's response with corresponding content type",
    tags=["Chat"])
async def chat_handler(
    request: Request,
    background_tasks: BackgroundTasks,
    session_id: str = Form(..., description="ID of the chat session"),
    # ... rest of parameters
    message: str | None = Form(None, description="Text message to send"),
    audio: UploadFile | None = File(None, description="Audio file to process"),  # noqa: B008
    image: UploadFile | None = File(None, description="Image file to analyze"),  # noqa: B008
):
    """Handle chat interactions from Next.js frontend"""
    try:
        user_id = request.state.user_id
        
        # Verify session ownership
        session = await db.get_chat_session(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
            
        if session.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to use this chat session")
        
        # Initialize variables for content and buffers
        content = ""
        llm_content = ""
        audio_buffer = None
        image_bytes = None

        # Process different input types
        if audio:
            audio_data = await audio.read()
            content = await speech_to_text.transcribe(audio_data)
            llm_content = content
            audio_buffer = audio_data
        elif image:
            image_bytes = await image.read()
            analyzer_prompt = f"User message: {message}\nPlease describe what you see in this image in the context of the user message." if message else "Please describe what you see in this image in the context of our conversation."
            image_analysis = await image_to_text.analyze_image(
                image_bytes,
                analyzer_prompt
            )
            content = message if message else "Sent an image"
            llm_content = f"User sent an image. Image description: {image_analysis}\n\nUser message: {message}" if message else f"User sent an image. Image description: {image_analysis}"
        elif message:
            content = message
            llm_content = message
        else:
            raise HTTPException(status_code=400, detail="No valid input provided")
            
        # Create and store user message
        msg_type = "conversation"
        if image:
            msg_type = "image"
        elif audio:
            msg_type = "audio"
            
        user_message = Message(
            session_id=session_id,
            sender="user",
            content=MessageContent(
                type=msg_type,
                text=content,
            ),
            audio=base64.b64encode(audio_buffer).decode('utf-8') if audio_buffer else None,
            image=base64.b64encode(image_bytes).decode('utf-8') if image_bytes else None
        )
        stored_user_message = await db.save_message(user_message)

        # Process message through the graph agent
        async with AsyncSqliteSaver.from_conn_string(
            settings.SHORT_TERM_MEMORY_DB_PATH
        ) as short_term_memory:
            graph = graph_builder.compile(checkpointer=short_term_memory)
            await graph.ainvoke(
                {
                    "messages": [HumanMessage(content=llm_content)],
                    "user_id": user_id,
                },
                {"configurable": {"thread_id": session_id}},
            )

            output_state = await graph.aget_state(
                config={"configurable": {"thread_id": session_id}}
            )

        workflow = output_state.values.get("workflow", "conversation")
        response_message = output_state.values["messages"][-1].content
        knowledge_sources = build_knowledge_sources(
            output_state.values.get("retrieved_evidence") or []
        )

        # Create and store assistant message
        assistant_message = Message(
            session_id=session_id,
            sender="assistant",
            content=MessageContent(
                type=workflow,
                text=response_message,
                sources=knowledge_sources or None,
            )
        )

        # Handle different response types
        if workflow == "audio":
            audio_buffer = output_state.values["audio_buffer"]
            if isinstance(audio_buffer, bytes):
                assistant_message.audio = base64.b64encode(audio_buffer).decode('utf-8')
            elif isinstance(audio_buffer, BytesIO):
                assistant_message.audio = base64.b64encode(audio_buffer.getvalue()).decode('utf-8')
            else:
                raise ValueError("Unsupported audio buffer format")
                
        elif workflow == "image":
            image_path = output_state.values["image_path"]
            with open(image_path, "rb") as f:  # noqa: ASYNC230
                assistant_message.image = base64.b64encode(f.read()).decode('utf-8')

        # Store assistant's response
        stored_assistant_message = await db.save_message(assistant_message)
        session_title = None

        if session.title == "New Chat Session":
            try:
                generated_title = await generate_chat_session_title(
                    content,
                    str(response_message),
                )
            except Exception as e:
                logger.warning(
                    "Could not generate title for chat session %s: %s",
                    session_id,
                    e,
                )
                generated_title = normalize_chat_session_title("", content)

            try:
                title_updated = await db.update_chat_session(
                    session_id,
                    {"title": generated_title},
                )
                if title_updated:
                    session_title = generated_title
            except Exception as e:
                logger.warning(
                    "Could not persist title for chat session %s: %s",
                    session_id,
                    e,
                )

        # Prepare response data
        response_data = {
            "_id": str(stored_assistant_message.id),
            "timestamp": stored_assistant_message.timestamp,
            "sender": stored_assistant_message.sender,
            "session_id": session_id,
            "content": stored_assistant_message.content.model_dump(by_alias=True),
            "audio": stored_assistant_message.audio,
            "image": stored_assistant_message.image,
            "session_title": session_title,
        }

        # Trigger background processing for dashboard (errors, badges)
        logger.info(f"Queuing dashboard analysis for user {user_id}, message {stored_user_message.id}")
        background_tasks.add_task(
            DashboardService.process_message_for_dashboard,
            user_id,
            str(stored_user_message.id)
        )

        return response_data

    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error processing message")
        raise HTTPException(status_code=500, detail=str(e))


@chat_router.get("/api/messages/{session_id}",
    response_model=list[dict],
    summary="Get session messages",
    description="Retrieves all messages for a specific chat session",
    response_description="List of messages with their content and metadata",
    tags=["Messages"])
async def get_session_messages(
    request: Request,
    session_id: str = Path(..., description="The ID of the chat session to get messages from")
):
    """Retrieve all messages for a session"""
    try:
        user_id = request.state.user_id
        
        # Verify session ownership
        session = await db.get_chat_session(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
            
        if session.user_id != user_id:
            raise HTTPException(status_code=403, detail="Not authorized to access this chat session")
        
        messages = await db.get_messages(session_id)
        return [
            {
                **msg.model_dump(by_alias=True),
                "audio": msg.audio if msg.audio else None,  # Ensure audio is included in response
                "image": msg.image if msg.image else None,  # Ensure image is included in response
            }
            for msg in messages
        ]
    except Exception as e:
        logger.exception("Error retrieving messages")
        raise HTTPException(status_code=500, detail=str(e))


@chat_router.get("/api/health",
    response_model=dict[str, str],
    summary="Health check",
    description="Check if the API is up and running",
    response_description="Service status",
    tags=["System"])
async def health_check():
    """Health check endpoint"""
    return {"status": "ok"}

