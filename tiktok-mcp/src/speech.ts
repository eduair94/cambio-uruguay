// The audio of one TikTok video through Whisper, for when TikTok publishes no transcript. Shared by
// the MCP's tiktok_video (tools.ts) and the OMEN 15 collector (collect.ts), so both say the same
// thing when there is no key, no ffmpeg or no audio. Downloads into a temporary folder deleted at
// once; the only thing sent anywhere is the audio, to OpenAI (whisper.ts).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { downloadVideo, extractAudio, ffmpegAvailable, withTempDir } from "../../classes/rentalreactions/video";
import type { VideoDetail } from "../../classes/tiktok/detail";
import type { TranscriptCue } from "../../classes/tiktok/transcript";
import { openaiKey, WHISPER_MAX_SECONDS, whisperTranscribe } from "./whisper";

/** What the speech model heard, or why it was not asked. */
export type SpeechResult = { cues: TranscriptCue[] } | { note: string };

export async function transcribeAudio(detail: VideoDetail): Promise<SpeechResult> {
  const key = await openaiKey();
  if (!key) return { note: "No hay clave de OpenAI (OPENAI_ENV_FILE u OPENAI_API_KEY en el env del servidor), así que no se transcribió el audio." };
  if (!detail.playAddr) return { note: "TikTok no dio un archivo de video: suele ser un carrusel de fotos (el texto está en las imágenes) o un video borrado." };
  if (detail.durationSec && detail.durationSec > WHISPER_MAX_SECONDS) {
    return { note: `El video dura más de ${String(WHISPER_MAX_SECONDS / 60)} minutos: no se transcribe el audio.` };
  }
  if (!(await ffmpegAvailable())) return { note: "ffmpeg no está en el PATH: no se pudo sacar el audio para transcribirlo." };
  try {
    return await withTempDir(async (dir): Promise<SpeechResult> => {
      const file = join(dir, "video.mp4");
      if (!(await downloadVideo(detail.playAddr!, file, fetch, detail.playCookie))) return { note: "No se pudo bajar el video para transcribir el audio." };
      const audio = await extractAudio(file, dir);
      if (!audio) return { note: "El video no tiene audio que transcribir." };
      const cues = await whisperTranscribe(await readFile(audio), key);
      return cues.length ? { cues } : { note: "Whisper no reconoció habla en el audio." };
    });
  } catch (error) {
    return { note: `La transcripción con Whisper falló: ${error instanceof Error ? error.message : String(error)}.` };
  }
}
