import asyncio
import json
from datetime import datetime, timezone

from openai import AsyncOpenAI

from app.config import settings

client = AsyncOpenAI(api_key=settings.openai_api_key)

SYSTEM_PROMPT = (
    "You are a text classification model. Classify the given text into exactly one "
    "of the provided categories. Respond with ONLY a JSON object: "
    '{"label": "chosen_label", "confidence": 0.85}. '
    "Be well-calibrated — if genuinely unsure between categories, give lower confidence."
)


async def classify_text(
    text: str,
    label_options: list[str],
    max_retries: int = 3,
) -> dict | None:
    user_prompt = (
        f"Categories: {', '.join(label_options)}\n\n"
        f"Text: {text}"
    )

    for attempt in range(max_retries):
        try:
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=50,
            )
            content = response.choices[0].message.content or ""
            content = content.strip()
            # Strip markdown code fences if present
            if content.startswith("```"):
                content = content.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

            result = json.loads(content)
            label = result.get("label", "").strip().lower()
            confidence = float(result.get("confidence", 0.0))

            # Validate label is one of the options
            label_lower_map = {l.lower(): l for l in label_options}
            if label not in label_lower_map:
                continue

            confidence = max(0.0, min(1.0, confidence))

            return {
                "label": label_lower_map[label],
                "confidence": confidence,
                "model": "gpt-4o-mini",
                "timestamp": datetime.now(timezone.utc),
            }
        except Exception:
            if attempt < max_retries - 1:
                await asyncio.sleep(2 ** attempt)
            continue

    return None


def compute_difficulty(confidence: float) -> str:
    if confidence > 0.8:
        return "easy"
    elif confidence >= 0.5:
        return "medium"
    else:
        return "hard"
