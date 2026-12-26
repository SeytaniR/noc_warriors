"""
scripts/generate_voices.py

Generates crisp, punchy English neural character voice lines for NOC Warriors
(5 playable heroes, 2 intern pets, and Mestre Fernando) into `assets/voices/*.mp3`
using Microsoft Edge Neural TTS (`edge-tts`).

Run:
    uv run --with edge-tts python scripts/generate_voices.py
"""

import asyncio
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "voices"

# (clip_id, voice_name, pitch, rate, text)
VOICE_LINES = [
    # Cledenir — Deep Kratos-style warrior
    ("cledenir_select", "en-US-ChristopherNeural", "-16Hz", "-6%", "The Ghost of P B X answers the call!"),
    ("cledenir_skill", "en-US-ChristopherNeural", "-16Hz", "-6%", "Feel ninety volts of fury!"),
    ("cledenir_ult", "en-US-ChristopherNeural", "-16Hz", "-6%", "Unleash the SIP Trunk fury!"),
    ("cledenir_battle", "en-US-ChristopherNeural", "-16Hz", "-6%", "Hold the line... forever!"),
    # Thiago — Heroic Zelda-style NOC supervisor
    ("thiago_select", "en-US-GuyNeural", "+2Hz", "+6%", "The link is up! Let's close these tickets!"),
    ("thiago_skill", "en-US-GuyNeural", "+2Hz", "+6%", "S L A Shield! Ticket rejected!"),
    ("thiago_ult", "en-US-GuyNeural", "+2Hz", "+6%", "Hear the Ocarina of the Night Shift!"),
    ("thiago_battle", "en-US-GuyNeural", "+2Hz", "+6%", "Master Fiber, strike true!"),
    # Filipe — Brooding Batman Vibe Code vigilante
    ("filipe_select", "en-US-EricNeural", "-18Hz", "-8%", "I am the Prompt Knight. Deploying code."),
    ("filipe_skill", "en-US-EricNeural", "-18Hz", "-8%", "Time for a git revert!"),
    ("filipe_ult", "en-US-EricNeural", "-18Hz", "-8%", "Light the Bat Signal! Swarm online!"),
    ("filipe_battle", "en-US-EricNeural", "-18Hz", "-8%", "Vibe code never misses."),
    # Bruno — Cocky Albion Online T8.4 veteran
    ("bruno_select", "en-US-RogerNeural", "-4Hz", "+8%", "Tier eight point four. Easy full loot!"),
    ("bruno_skill", "en-US-RogerNeural", "-4Hz", "+8%", "Press F in chat!"),
    ("bruno_ult", "en-US-RogerNeural", "-4Hz", "+8%", "Stampede! Fifty tickets closed!"),
    ("bruno_battle", "en-US-RogerNeural", "-4Hz", "+8%", "Thanks for the loot, buddy!"),
    # Paulo — Calm Asuma OLT Jounin sensei
    ("paulo_select", "en-US-SteffanNeural", "-8Hz", "-4%", "Just another shift on the O L T."),
    ("paulo_skill", "en-US-SteffanNeural", "-8Hz", "-4%", "Wind style: G PON slash!"),
    ("paulo_ult", "en-US-SteffanNeural", "-8Hz", "-4%", "Witness the O L T Guardian!"),
    ("paulo_battle", "en-US-SteffanNeural", "-8Hz", "-4%", "Quick smoke break... then lights out."),
    # Gilbert — Energetic chibi Minecraft intern pet
    ("gilbert_select", "en-US-AndrewNeural", "+16Hz", "+12%", "Gilbert here! Mining energy drinks for the team!"),
    ("gilbert_leave", "en-US-AndrewNeural", "+16Hz", "+12%", "Be right back, crafting a boost!"),
    ("gilbert_deliver", "en-US-AndrewNeural", "+16Hz", "+12%", "Fresh energy drink! Extra damage, go!"),
    # Joao — Heroic mini Warhammer Space Marine intern pet
    ("joao_select", "en-GB-RyanNeural", "+12Hz", "+10%", "Brother Joao reporting for intern duty!"),
    ("joao_leave", "en-GB-RyanNeural", "+12Hz", "+10%", "For the Emperor... and energy drinks!"),
    ("joao_deliver", "en-GB-RyanNeural", "+12Hz", "+10%", "Sacred refill delivered! Stay strong, brother!"),
    # Mestre Fernando — Wise British NOC Archmage
    ("fernando_appear", "en-GB-ThomasNeural", "-10Hz", "-8%", "Before escalating the ticket, check the physical layer!"),
    ("fernando_vanish", "en-GB-ThomasNeural", "-10Hz", "-8%", "Ziiiiiiip!"),
    # Cabelo — Cheeky Upside Down King Dog diner owner
    ("cabelo_offer", "en-US-RogerNeural", "-12Hz", "-4%", "Welcome to Cabelo's King Dog! Eight reais for a mystery snack. Totally fresh... trust me, boss!"),
    ("cabelo_full", "en-US-RogerNeural", "-12Hz", "+2%", "Jackpot! Straight out of the fryer! Full signal restored!"),
    ("cabelo_sick", "en-US-RogerNeural", "-12Hz", "-8%", "Ooh... maybe that mayo was from yesterday. Good luck out there!"),
    ("cabelo_dead", "en-US-RogerNeural", "-12Hz", "-10%", "Oof! Food poisoning! Blame the supplier!"),
]


async def synth_one(sem: asyncio.Semaphore, clip_id: str, voice: str, pitch: str, rate: str, text: str) -> None:
    """Synthesize one MP3 voice line concurrently with skip-if-present and retries."""
    dest = OUT_DIR / f"{clip_id}.mp3"
    if dest.exists() and dest.stat().st_size > 2000:
        return
    async with sem:
        for attempt in range(1, 4):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, pitch=pitch, rate=rate)
                await comm.save(str(dest))
                if dest.exists() and dest.stat().st_size > 2000:
                    print(f"Generated {dest.name} ({dest.stat().st_size} bytes)")
                    return
            except Exception as exc:
                if attempt == 3:
                    raise
                print(f"Retrying {dest.name} (attempt {attempt}): {exc}")
                await asyncio.sleep(0.8 * attempt)


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(2)
    tasks = [synth_one(sem, *spec) for spec in VOICE_LINES]
    await asyncio.gather(*tasks)
    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3"))
    print(f"Done: {len(VOICE_LINES)} voice clips, total {total_bytes / 1024:.1f} KB")


if __name__ == "__main__":
    asyncio.run(main())
