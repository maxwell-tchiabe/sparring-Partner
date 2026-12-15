from typing import Literal

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from pydantic import BaseModel, Field

from ai_companion.core.prompts import (
    CHARACTER_CARD_PROMPT,
    DOMAIN_DETECTION_PROMPT,
    HYDE_PROMPT,
    ROUTER_PROMPT,
)
from ai_companion.graph.utils.helpers import AsteriskRemovalParser, get_chat_model


class DomainClassification(BaseModel):
    domain: Literal[
        "finance_investing",
        "financing_mortgages",
        "real_estate",
        "taxes_legal",
        "none",
    ] = Field(description="The most relevant domain for the user's latest intent")


class RouterResponse(BaseModel):
    response_type: str = Field(
        description="The response type to give to the user. It must be one of: 'conversation', 'image' or 'audio'"
    )


class ChatTitleResponse(BaseModel):
    title: str = Field(
        description="A concise chat title containing between 3 and 8 words"
    )


def normalize_chat_session_title(title: str, fallback: str) -> str:
    printable_title = "".join(
        character for character in title.strip().strip("\"'") if character.isprintable()
    )
    printable_title = " ".join(printable_title.split())
    words = printable_title.split()

    if 3 <= len(words) <= 8:
        return " ".join(words)[:255]

    if len(words) > 8:
        return " ".join(words[:8])[:255]

    fallback_words = fallback.split()
    if fallback_words:
        fallback_title = "Chat about " + " ".join(fallback_words[:5])
        fallback_words = fallback_title.split()
        if len(fallback_words) >= 3:
            return " ".join(fallback_words)[:255]

    return "New conversation topic"


async def generate_chat_session_title(
    first_user_message: str,
    first_assistant_message: str,
) -> str:
    prompt = ChatPromptTemplate.from_messages(
        [
            (
                "system",
                (
                    "Create a concise title for this first chat exchange. "
                    "Return exactly 3 to 8 words. Use the main topic, not greetings or "
                    "generic labels. Do not add quotes or punctuation at the end."
                ),
            ),
            (
                "human",
                (
                    "User message:\n{user_message}\n\n"
                    "Assistant response:\n{assistant_message}"
                ),
            ),
        ]
    )
    model = get_chat_model(temperature=0.2).with_structured_output(
        ChatTitleResponse,
        method="json_schema",
        strict=True,
    )
    response = await (prompt | model).ainvoke(
        {
            "user_message": first_user_message[:2000],
            "assistant_message": first_assistant_message[:2000],
        }
    )
    return normalize_chat_session_title(
        response.title,
        first_user_message,
    )


def get_router_chain():
    model = get_chat_model(temperature=0.3).with_structured_output(
        RouterResponse,
        method="json_schema",
        strict=True,
    )

    prompt = ChatPromptTemplate.from_messages(
        [("system", ROUTER_PROMPT), MessagesPlaceholder(variable_name="messages")]
    )

    return prompt | model


def get_domain_detection_chain():
    model = get_chat_model(temperature=0.0).with_structured_output(
        DomainClassification,
        method="json_schema",
        strict=True,
    )
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", DOMAIN_DETECTION_PROMPT),
            MessagesPlaceholder(variable_name="messages"),
        ]
    )
    return prompt | model


def get_hyde_chain():
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", HYDE_PROMPT),
            ("human", "User question:\n{query}"),
        ]
    )
    return prompt | get_chat_model(temperature=0.2) | StrOutputParser()


def get_character_response_chain(summary: str = ""):
    model = get_chat_model()
    system_message = CHARACTER_CARD_PROMPT

    if summary:
        system_message += (
            f"\n\nSummary of conversation earlier between Ava and the user: {summary}"
        )

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", system_message),
            MessagesPlaceholder(variable_name="messages"),
        ]
    )

    return prompt | model | AsteriskRemovalParser()
