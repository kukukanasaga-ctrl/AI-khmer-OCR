"""Khmer-aware text-to-speech: turns a chat reply into speakable audio.

A reply is Markdown, often mixing Khmer with Latin acronyms and English
honorifics, and a Khmer voice reads those letter by letter with the wrong
sound. The text is normalised for speech, the voice is picked from the script
the text is actually written in, and audio comes from Microsoft's neural
voices with gTTS as the fallback.
"""
from __future__ import annotations

import io
import logging
import re
from typing import Optional

logger = logging.getLogger("cambo.services.tts")

# Longest reply we will speak; anything past this is dropped, not refused.
MAX_SPEECH_CHARS = 25_000

_KHMER = re.compile(r"[\u1780-\u17FF]")
_CHINESE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff]")


# Letter-by-letter Khmer phonetic pronunciation map for uppercase English letters
KHMER_LETTER_SOUNDS = {
    "A": "អេ", "B": "ប៊ី", "C": "ស៊ី", "D": "ឌី", "E": "អ៊ី",
    "F": "អែហ្វ", "G": "ជី", "H": "អេច", "I": "អាយ", "J": "ជេ",
    "K": "ខេ", "L": "អែល", "M": "អឹម", "N": "អិន", "O": "អូ",
    "P": "ភី", "Q": "គ្យូ", "R": "អ័រ", "S": "អេស", "T": "ធី",
    "U": "យូ", "V": "វី", "W": "ដាប់ប៊លយូ", "X": "អិច", "Y": "វ៉ាយ",
    "Z": "ហ្ស៊ិត",
}

# Well-known Cambodian & tech institutional acronyms
CUSTOM_ACRONYMS = {
    r"\bSastra\s+AI\b": "សាស្ត្រា អេអាយ",
    r"\bPNC\b": "ភី អិន ស៊ី",
    r"\bSKAI\b": "អេស ខេ អេ អាយ",
    r"\bABA\b": "អេ ប៊ី អេ",
    r"\bAI\b": "អេអាយ",
    r"\bKHQR\b": "ខេអេក្យូអ័រ",
    r"\bUSD\b": "ដុល្លារ",
    r"\bKHR\b": "រៀល",
    r"\bUNESCO\b": "យូណេស្កូ",
    r"\bNBC\b": "ធនាគារជាតិ",
    r"\bCADT\b": "ស៊ី អេ ឌី ធី",
    r"\bRUPP\b": "អ័រ យូ ភី ភី",
    r"\bITC\b": "អាយ ធី ស៊ី",
    r"\bEDC\b": "អ៊ី ឌី ស៊ី",
    r"\bMoEYS\b": "ក្រសួងអប់រំ",
    r"\bMOEYS\b": "ក្រសួងអប់រំ",
    r"\bMLVT\b": "ក្រសួងការងារ",
    r"\bMPTC\b": "ក្រសួងប្រៃសណីយ៍",
    r"\bMEF\b": "ក្រសួងសេដ្ឋកិច្ច",
    r"\bMISTI\b": "ក្រសួងឧស្សាហកម្ម",
    r"\bPDF\b": "ភី ឌី អែហ្វ",
    r"\bHTML\b": "អេច ធី អឹម អែល",
    r"\bCSS\b": "ស៊ី អេស អេស",
    r"\bJS\b": "ជេ អេស",
    r"\bAPI\b": "អេ ភី អាយ",
    r"\bSDK\b": "អេស ឌី ខេ",
    r"\bUI\b": "យូ អាយ",
    r"\bUX\b": "យូ អិច",
    r"\bIT\b": "អាយ ធី",
    r"\bCPU\b": "ស៊ី ភី យូ",
    r"\bRAM\b": "រ៉េម",
    r"\bROM\b": "រ៉ូម",
    r"\bURL\b": "យូ អ័រ អែល",
    r"\bID\b": "អាយ ឌី",
    r"\bSMS\b": "អេស អឹម អេស",
    r"\bSOS\b": "អេស អូ អេស",
    r"\bWiFi\b": "វ៉ាយហ្វាយ",
    r"\bWIFI\b": "វ៉ាយហ្វាយ",
    r"\bUSB\b": "យូ អេស ប៊ី",
}


def normalize_speech_text(text: str) -> str:
    # 1. Strip markdown code blocks and inline code
    t = re.sub(r"```[\s\S]*?```", " ", text)
    t = re.sub(r"`([^`]+)`", r"\1", t)
    # 2. Strip images and links
    t = re.sub(r"!\[(.*?)\]\(.*?\)", r"\1", t)
    t = re.sub(r"\[(.*?)\]\(.*?\)", r"\1", t)
    # 3. Strip URLs
    t = re.sub(r"https?://\S+", " ", t)
    # 4. Strip markdown headers, blockquotes, horizontal rules
    t = re.sub(r"#{1,6}\s*", "", t)
    t = re.sub(r"^\s*>\s*", "", t, flags=re.MULTILINE)
    t = re.sub(r"^\s*[-*_]{3,}\s*$", "", t, flags=re.MULTILINE)
    # 5. Strip table pipes and markdown list bullets
    t = re.sub(r"\|", " ", t)
    t = re.sub(r"^\s*[-*+]\s+", "", t, flags=re.MULTILINE)
    t = re.sub(r"^\s*\d+\.\s+", "", t, flags=re.MULTILINE)
    # 6. Strip bold, italic, strikethrough markdown
    t = re.sub(r"(\*\*|__)(.*?)\1", r"\2", t)
    t = re.sub(r"(\*|_)(.*?)\1", r"\2", t)
    t = re.sub(r"~~(.*?)~~", r"\1", t)
    # 7. Strip decorative emojis and pictographs
    t = re.sub(r"[\U00010000-\U0010ffff]", "", t)
    t = re.sub(r"[\u2600-\u27BF\u2300-\u23FF]", "", t)

    # 8. Khmer-only rewrites. English or Chinese text is read by a voice for that language,
    # which says "Dr." or "PDF" correctly itself; Khmerising it would garble the reading.
    has_khmer = bool(_KHMER.search(t))
    if not has_khmer:
        return _one_sentence_per_line(t)

    # 9. Honorific pronouns & titles (Mr. -> លោក, Ms./Miss -> កញ្ញា, Mrs. -> លោកស្រី, Dr. -> លោកបណ្ឌិត)
    t = re.sub(r"\bMr\.?\s+", "លោក ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMrs\.?\s+", "លោកស្រី ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMs\.?\s+", "កញ្ញា ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMiss\s+", "កញ្ញា ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bDr\.?\s+", "លោកបណ្ឌិត ", t, flags=re.IGNORECASE)
    t = re.sub(r"\bProf\.?\s+", "សាស្ត្រាចារ្យ ", t, flags=re.IGNORECASE)

    # Standalone pronouns without trailing space
    t = re.sub(r"\bMr\.?\b", "លោក", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMrs\.?\b", "លោកស្រី", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMs\.?\b", "កញ្ញា", t, flags=re.IGNORECASE)
    t = re.sub(r"\bMiss\b", "កញ្ញា", t, flags=re.IGNORECASE)
    t = re.sub(r"\bDr\.?\b", "លោកបណ្ឌិត", t, flags=re.IGNORECASE)
    t = re.sub(r"\bProf\.?\b", "សាស្ត្រាចារ្យ", t, flags=re.IGNORECASE)

    # 10. Known institutional and specialized acronyms
    for pat, rep in CUSTOM_ACRONYMS.items():
        t = re.sub(pat, rep, t, flags=re.IGNORECASE)

    # 11. Read any remaining uppercase acronyms (2 to 7 letters) letter-by-letter in Khmer
    # e.g., PNC -> ភី អិន ស៊ី, SKAI -> អេស ខេ អេ អាយ, ABA -> អេ ប៊ី អេ
    def _spell_letter_by_letter(m):
        word = m.group(0)
        # Skip if word is already a known Khmer string
        if any("\u1780" <= c <= "\u17FF" for c in word):
            return word
        sounds = [KHMER_LETTER_SOUNDS.get(c, c) for c in word]
        return " ".join(sounds)

    t = re.sub(r"\b[A-Z]{2,7}\b", _spell_letter_by_letter, t)

    # 12. Pauses + whitespace
    return _one_sentence_per_line(t)


# Characters that already end a spoken phrase (Khmer, Latin and CJK punctuation).
_PHRASE_END = "។៕?!.:;…,!?。！？；：、"


def _one_sentence_per_line(text: str) -> str:
    """Turn each line (heading, list item, paragraph) into its own spoken sentence.

    Speech voices only pause and drop their tone at sentence punctuation. Markdown structure
    has none, so without this a heading runs straight into the next sentence and a list is
    read as one breathless phrase. Lines without closing punctuation get the script's full
    stop (។ for Khmer, 。 for Chinese, . otherwise); then the lines are joined into one text.
    """

    sentences = []
    for line in text.split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if not line:
            continue
        if line[-1] not in _PHRASE_END:
            if _KHMER.search(line):
                line += "។"
            elif _CHINESE.search(line):
                line += "。"
            else:
                line += "."
        sentences.append(line)
    return " ".join(sentences)


# Persona → Microsoft neural voice. Microsoft has only two Khmer voices (Piseth, Sreymom), so
# personas are those voices with small pitch/rate changes. Kept small on purpose: shifting a
# neural voice's pitch much past ~7% (≈8 Hz for Piseth, ≈12 Hz for Sreymom) or its speed past
# ~10% makes it sound processed rather than human. Elders and the monk speak slower and
# lower; the presenter, the youth and the child a little brighter and quicker.
TTS_VOICE_PROFILES = {
    # Standard base voices
    "km-KH-PisethNeural": {"base": "km-KH-PisethNeural", "rate": "+0%", "pitch": "+0Hz"},
    "km-KH-SreymomNeural": {"base": "km-KH-SreymomNeural", "rate": "+0%", "pitch": "+0Hz"},
    "en-US-AvaNeural": {"base": "en-US-AvaNeural", "rate": "+0%", "pitch": "+0Hz"},
    # Khmer personas
    "prof-chan": {"base": "km-KH-PisethNeural", "rate": "-6%", "pitch": "-5Hz"},       # សាស្ត្រាចារ្យ ច័ន្ទ (Senior Professor)
    "teacher-sokha": {"base": "km-KH-PisethNeural", "rate": "+4%", "pitch": "+2Hz"},   # លោកគ្រូ សុខា (Tech & STEM Educator)
    "teacher-bopha": {"base": "km-KH-SreymomNeural", "rate": "-3%", "pitch": "+4Hz"},  # អ្នកគ្រូ បុប្ផា (Khmer Literature Teacher)
    "monk-dhammo": {"base": "km-KH-PisethNeural", "rate": "-10%", "pitch": "-6Hz"},    # ព្រះតេជគុណ ធម្មរង្សី (Peaceful Dhamma Talk)
    "news-sopheap": {"base": "km-KH-SreymomNeural", "rate": "+5%", "pitch": "+6Hz"},   # កញ្ញា សុភាព (Professional Presenter)
    "biz-vaddhana": {"base": "km-KH-PisethNeural", "rate": "+5%", "pitch": "-2Hz"},    # លោក វឌ្ឍនា (Entrepreneur / Executive)
    "youth-dara": {"base": "km-KH-PisethNeural", "rate": "+8%", "pitch": "+6Hz"},      # យុវជន តារា (Energetic Modern Youth)
    "young-devi": {"base": "km-KH-SreymomNeural", "rate": "+4%", "pitch": "+12Hz"},    # កុមារី ទេវី (Curious Young Learner)
    "grandpa-kong": {"base": "km-KH-PisethNeural", "rate": "-10%", "pitch": "-8Hz"},   # លោកតា គង់ (Elder Historian & Storyteller)
    "grandma-mao": {"base": "km-KH-SreymomNeural", "rate": "-9%", "pitch": "-6Hz"},    # លោកយាយ ម៉ៅ (Gentle Folk Storyteller)
    # Custom Professor Alias
    "custom-professor": {"base": "km-KH-PisethNeural", "rate": "-6%", "pitch": "-5Hz"},
}

# The voice that reads each script, by the persona's gender. The English ones are Microsoft's
# "Multilingual" voices — its most conversational — which also detect and read French etc.
_VOICE_BY_SCRIPT = {
    "khmer": {"male": "km-KH-PisethNeural", "female": "km-KH-SreymomNeural"},
    "chinese": {"male": "zh-CN-YunxiNeural", "female": "zh-CN-XiaoxiaoNeural"},
    "latin": {"male": "en-US-AndrewMultilingualNeural", "female": "en-US-AvaMultilingualNeural"},
}
_FEMALE_VOICES = ("Sreymom", "Ava", "Emma", "Xiaoxiao", "Vivienne")


def tts_voice(voice_id: Optional[str], text: str) -> tuple[str, str, str]:
    """(voice, rate, pitch) for reading `text` with the user's chosen persona.

    The persona sets the gender and the subtle rate/pitch; the text's script picks the voice,
    so an English or Chinese reply isn't read with a Khmer accent (or Khmer with an English
    one). An unlisted raw "…Neural" voice name is an explicit choice and is used as given.
    """
    profile = TTS_VOICE_PROFILES.get(voice_id or "")
    if profile is None:
        if voice_id and voice_id.endswith("Neural"):
            return voice_id, "+0%", "+0Hz"
        profile = TTS_VOICE_PROFILES["km-KH-PisethNeural"]
    gender = "female" if any(name in profile["base"] for name in _FEMALE_VOICES) else "male"
    if _KHMER.search(text):
        script = "khmer"
    elif _CHINESE.search(text):
        script = "chinese"
    else:
        script = "latin"
    return _VOICE_BY_SCRIPT[script][gender], profile["rate"], profile["pitch"]


class EmptySpeech(ValueError):
    """Nothing left to read once the Markdown was stripped."""


class SpeechSynthesisError(RuntimeError):
    """Neither the neural voice nor the gTTS fallback could produce audio."""


async def synthesize_speech(text: str, voice: Optional[str] = None) -> bytes:
    """MP3 audio for `text`, read in the language the text is written in."""
    clean_text = normalize_speech_text(text)
    if not clean_text:
        raise EmptySpeech("Text is empty after normalization")
    clean_text = clean_text[:MAX_SPEECH_CHARS]

    base_voice, rate, pitch = tts_voice(voice, clean_text)
    try:
        audio = await _neural_speech(clean_text, base_voice, rate, pitch)
        if audio:
            return audio
    except Exception as exc:
        logger.warning("Neural TTS failed with voice=%s: %s, falling back to gTTS", base_voice, exc)

    try:
        return _gtts_speech(clean_text)
    except Exception as exc:
        logger.error("TTS fallback failed: %s", exc)
        raise SpeechSynthesisError(f"TTS synthesis error: {exc}") from exc


async def _neural_speech(text: str, voice: str, rate: str, pitch: str) -> bytes:
    """Microsoft neural voice audio; empty bytes when the service sends no audio."""
    import edge_tts

    communicate = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch)
    audio = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
    return bytes(audio)


def _gtts_speech(text: str) -> bytes:
    """Fallback voice for when the neural service is unreachable."""
    from gtts import gTTS

    lang = "km" if _KHMER.search(text) else "zh-CN" if _CHINESE.search(text) else "en"
    buffer = io.BytesIO()
    gTTS(text=text, lang=lang, slow=False).write_to_fp(buffer)
    return buffer.getvalue()
