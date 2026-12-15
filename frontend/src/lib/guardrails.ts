export const MAX_CHAT_INPUT_CHARACTERS = 10_000;
export const MAX_CHAT_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export function validateChatSubmission(
  text: string,
  audioFile: File | null,
  imageFile: File | null
): void {
  if (text.length > MAX_CHAT_INPUT_CHARACTERS) {
    throw new Error(
      `Text must be ${MAX_CHAT_INPUT_CHARACTERS} characters or fewer.`
    );
  }
  if (audioFile && imageFile) {
    throw new Error('Send one audio or image attachment at a time.');
  }
  const attachment = audioFile ?? imageFile;
  if (attachment && attachment.size > MAX_CHAT_ATTACHMENT_BYTES) {
    throw new Error('Attachments must be 10 MiB or smaller.');
  }
  if (
    imageFile &&
    !['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type)
  ) {
    throw new Error('Only JPEG, PNG, or WebP images are supported.');
  }
  if (
    audioFile &&
    ![
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/webm',
      'audio/mp4',
      'audio/m4a',
      'audio/x-m4a',
      'audio/flac',
    ].includes(audioFile.type.split(';', 1)[0].toLowerCase())
  ) {
    throw new Error('Unsupported audio file type.');
  }
}
