import math
import re
from collections import Counter

TOKEN = re.compile(r"[^\W_]+", re.UNICODE)


def tokens(text):
    return TOKEN.findall(text.casefold())


def chunk_text(text, size=150, overlap=35):
    words = text.split()
    if not words:
        return []
    chunks = []
    step = size - overlap
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return chunks


def rank(question, chunks, limit=5):
    query = set(tokens(question))
    if not query or not chunks:
        return []
    terms = [Counter(tokens(c["text"])) for c in chunks]
    lengths = [sum(t.values()) for t in terms]
    avg = sum(lengths) / len(lengths) or 1
    n = len(terms)
    idf = {q: math.log(1 + (n - sum(q in t for t in terms) + 0.5) /
                         (sum(q in t for t in terms) + 0.5)) for q in query}
    results = []
    for chunk, counts, length in zip(chunks, terms, lengths):
        score = 0.0
        for word in query:
            freq = counts[word]
            if freq:
                score += idf[word] * freq * 2.5 / (freq + 1.5 * (0.25 + 0.75 * length / avg))
        if score > 0:
            results.append({**chunk, "score": round(score, 4)})
    return sorted(results, key=lambda x: (-x["score"], x["id"]))[:limit]
