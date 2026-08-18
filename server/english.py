"""
Lightweight, offline Indonesian -> English translation layer.

`bisindo-trans` only outputs natural Indonesian. This module converts that
Indonesian sentence into English using phrase overrides + a word dictionary,
so the demo needs no external API / network / keys.

It is intentionally scoped to the demo vocabulary; unknown words are passed
through unchanged (and flagged) rather than guessed.
"""

import re

# Multi-word phrases are matched first (longest-first) before single words.
PHRASE_MAP = {
    "terima kasih": "thank you",
    "selamat pagi": "good morning",
    "selamat siang": "good afternoon",
    "selamat malam": "good evening",
    "apa kabar": "how are you",
    "di mana": "where",
    "ke mana": "where to",
    "dari mana": "where from",
    "cara belajar": "how to study",
}

WORD_MAP = {
    # pronouns
    "saya": "I", "aku": "I", "kamu": "you", "anda": "you", "kita": "we",
    "kami": "we", "dia": "he/she", "mereka": "they", "ini": "this", "itu": "that",
    # verbs
    "makan": "eat", "minum": "drink", "pergi": "go", "jalan": "walk",
    "pulang": "go home", "belajar": "study", "tidur": "sleep", "suka": "like",
    "ingin": "want", "mau": "want", "datang": "come", "lihat": "see",
    "baca": "read", "tulis": "write", "bermain": "play", "bekerja": "work",
    "merasa": "feel", "bicara": "speak", "bantu": "help",
    # nouns
    "nasi": "rice", "air": "water", "makanan": "food", "nama": "name",
    "sekolah": "school", "rumah": "home", "ibu": "mother", "bapak": "father",
    "ayah": "father", "teman": "friend", "guru": "teacher", "buku": "book",
    "kucing": "cat", "anjing": "dog",
    # question words
    "siapa": "who", "apa": "what", "mana": "where", "kapan": "when",
    "mengapa": "why", "kenapa": "why", "bagaimana": "how", "berapa": "how many",
    # adjectives / states
    "senang": "happy", "gembira": "happy", "sedih": "sad", "bingung": "confused",
    "lapar": "hungry", "haus": "thirsty", "baik": "good", "besar": "big",
    "kecil": "small", "cantik": "beautiful",
    # misc / function words
    "halo": "hello", "hai": "hi", "ya": "yes", "tidak": "no", "bukan": "not",
    "dan": "and", "atau": "or", "di": "in", "ke": "to", "dari": "from",
    "yang": "that", "untuk": "for", "dengan": "with", "sedang": "is",
    "akan": "will", "sudah": "already", "cara": "way", "kabar": "news",
    "terima": "receive", "kasih": "give", "selamat": "congratulations",
    "pagi": "morning", "siang": "noon", "malam": "night", "sekarang": "now",
}


def _strip_punct(word):
    return re.sub(r"[^\wÀ-ÿ']", "", word, flags=re.UNICODE)


def translate_to_english(indonesian_text):
    """Translate an Indonesian sentence into rough English.

    Returns (english_text, unknown_words).
    Proper names (Title-cased mid-sentence, not the first word) pass through.
    """
    if not indonesian_text:
        return "", []

    # trailing punctuation to re-attach
    end_punct = ""
    m = re.search(r"([.?!]+)\s*$", indonesian_text)
    if m:
        end_punct = m.group(1)
        indonesian_text = indonesian_text[: m.start()]

    tokens = indonesian_text.split()
    lowered = [t.lower() for t in tokens]

    out = []
    unknown = []
    i = 0
    n = len(tokens)
    while i < n:
        matched = False
        # try phrases up to 3 words, longest first
        for span in (3, 2):
            if i + span <= n:
                phrase = " ".join(_strip_punct(w) for w in lowered[i : i + span])
                if phrase in PHRASE_MAP:
                    out.append(PHRASE_MAP[phrase])
                    i += span
                    matched = True
                    break
        if matched:
            continue

        raw = tokens[i]
        key = _strip_punct(raw).lower()
        if key in WORD_MAP:
            out.append(WORD_MAP[key])
        elif raw[:1].isupper() and i > 0:
            # likely a proper name detected by bisindo-trans fingerspelling
            out.append(raw)
        elif key == "":
            pass
        else:
            out.append(raw)
            unknown.append(raw)
        i += 1

    if not out:
        return "", unknown

    sentence = " ".join(out)
    sentence = sentence[0].upper() + sentence[1:]
    sentence += end_punct if end_punct else "."
    return sentence, unknown


if __name__ == "__main__":
    for s in [
        "Saya makan nasi.",
        "Selamat pagi.",
        "Terima kasih ibu.",
        "Siapa nama kamu.",
        "Saya ingin pergi sekolah.",
        "Nama saya Aldi.",
    ]:
        print(s, "->", translate_to_english(s))
