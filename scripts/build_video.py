import asyncio, os, subprocess, sys, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import edge_tts
import imageio_ffmpeg

ROOT = Path(r"D:\Tai Lieu Hoc Tap AI\Tai lieu tao boi AI\AI_Work_Outputs\2026-12-06_KiemTienOnline\BNB_Nym_MixGate")
MEDIA = ROOT / "media"
MEDIA.mkdir(exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

VOICE = "en-US-AndrewNeural"
W, H = 1920, 1080
BG = (243, 240, 234)       # #F3F0EA
SURFACE = (236, 233, 226)  # #ECE9E2
INK = (31, 30, 29)         # #1F1E1D
MUTED = (107, 102, 94)     # #6B665E
ACCENT = (181, 86, 47)     # #B5562F
PASS = (42, 115, 73)       # #2A7349
BORDER = (216, 212, 204)   # #D8D4CC

FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_MONO = r"C:\Windows\Fonts\consolab.ttf"

def get_font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()

SCENES = [
    {
        "id": "01_intro",
        "tag": "BNB PRIVACY HACKATHON  ·  NYM TRACK",
        "title": "MixGate: Network-Layer Privacy for BNB Chain Wallets",
        "sub": "Route BSC JSON-RPC, BEP-20 reads, and signed raw transactions through the Nym 3-hop Sphinx mixnet with fail-closed leak protection.",
        "img": "01_desktop_wallet.png",
        "narration": "Standard BNB Chain wallets leak your IP address to RPC nodes on every balance check and transaction broadcast. MixGate solves this by routing BNB Smart Chain JSON-RPC traffic through the Nym three-hop Sphinx mixnet using the official mix-fetch SDK.",
    },
    {
        "id": "02_wallet",
        "tag": "END-TO-END ON BNB SMART CHAIN (MAINNET 56 & TESTNET 97)",
        "title": "Private Portfolio Reads, BEP-20 Calls & Raw Tx Broadcast",
        "sub": "Custom Ethers v6 FetchRequest adapter routes eth_blockNumber, eth_gasPrice, BEP-20 balanceOf, eth_estimateGas, and eth_sendRawTransaction exclusively over Nym.",
        "img": "01_desktop_wallet.png",
        "narration": "Built on BNB Smart Chain Mainnet and Testnet, MixGate wraps Ethers version six with a custom mix-fetch transport. Users can inspect native BNB and BEP-20 USDT balances, estimate gas, and broadcast offline-signed raw transactions without ever exposing their origin IP to RPC providers.",
    },
    {
        "id": "03_leak_guard",
        "tag": "BYPASS DETECTION & PREVENTION",
        "title": "Fail-Closed Runtime Leak Guard + Strict CSP Enforcement",
        "sub": "installLeakGuard() wraps window.fetch and XMLHttpRequest before app mount. Direct clearnet calls to bsc-dataseed.bnbchain.org are blocked before network egress.",
        "img": "02_desktop_leak_guard.png",
        "narration": "To prevent accidental clearnet fallback, MixGate installs a fail-closed leak guard wrapping fetch and XMLHttpRequest before the application mounts, paired with a strict Content Security Policy that excludes all BSC RPC hosts. Clicking Simulate Direct Clearnet Leak proves direct requests are intercepted and blocked immediately.",
    },
    {
        "id": "04_benchmark",
        "tag": "VERIFIED ROUTING REPORT  ·  4 REAL FLOWS",
        "title": "Live Clearnet vs Nym Mixnet IP Echo & Latency Proof",
        "sub": "Clearnet IP 14.163.204.106 vs Nym Exit IP 185.246.188.212. Verified across BSC Mainnet head, BEP-20 balanceOf, BSC Testnet gas estimation, and IP echo.",
        "img": "03_desktop_benchmark.png",
        "narration": "Our live benchmark verifies a distinct Nym exit IP of 185.246.188.212 compared to our clearnet baseline, and measures latency across four real flows including BSC Mainnet block head, BEP-20 USDT reads, BSC Testnet gas estimation, and source-IP echo. Both Markdown and JSON routing reports export in one click.",
    },
    {
        "id": "05_outro",
        "tag": "OPEN-SOURCE MIT  ·  LIVE ON GITHUB PAGES",
        "title": "Reproducible, Tested & Ready for BNB Chain Builders",
        "sub": "Run npm test and npm run benchmark locally, or test the live Nym mixnet tunnel directly in your browser at nguyenhuuthang1206-byte.github.io/mixgate-bnb-nym.",
        "img": "04_mobile_hero.png",
        "narration": "MixGate is fully open source under the MIT license, passes all automated verification tests, and runs cleanly across desktop and mobile browsers. Try the live app or run the benchmark script yourself to verify network-layer privacy on BNB Chain.",
    },
]

async def synth_audio(text, out_mp3):
    for attempt in range(3):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate="+4%")
            await asyncio.wait_for(comm.save(str(out_mp3)), timeout=30)
            return
        except Exception as e:
            print(f"TTS retry {attempt+1} for {out_mp3.name}: {e}")
            await asyncio.sleep(2)
    raise RuntimeError(f"TTS failed for {out_mp3.name}")

def get_audio_duration(path):
    cmd = [FFMPEG, "-i", str(path), "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True)
    for line in p.stderr.splitlines():
        if "Duration:" in line:
            t = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = t.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 10.0

def render_slide(scene, out_png):
    canvas = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(canvas)

    # Top accent hairline
    draw.rectangle([0, 0, W, 6], fill=ACCENT)

    # Logo
    logo_path = ROOT / "public" / "logo.png"
    if logo_path.exists():
        logo = Image.open(logo_path).convert("RGB").resize((56, 56), Image.LANCZOS)
        canvas.paste(logo, (64, 42))

    # Header tag
    draw.text((136, 46), scene["tag"], fill=ACCENT, font=get_font(FONT_MONO, 20))
    draw.text((136, 74), "MixGate · BNB Chain × Nym Mixnet", fill=MUTED, font=get_font(FONT_REG, 18))

    # Left column text (x: 64..640)
    title_lines = textwrap.wrap(scene["title"], width=24)
    y = 160
    f_title = get_font(FONT_BOLD, 44)
    for line in title_lines:
        draw.text((64, y), line, fill=INK, font=f_title)
        y += 54

    y += 20
    sub_lines = textwrap.wrap(scene["sub"], width=40)
    f_sub = get_font(FONT_REG, 24)
    for line in sub_lines:
        draw.text((64, y), line, fill=MUTED, font=f_sub)
        y += 34

    # Key proof badge at bottom-left
    draw.rounded_rectangle([64, H - 180, 620, H - 96], radius=10, fill=SURFACE, outline=BORDER, width=2)
    draw.text((88, H - 160), "VERIFIED LIVE EVIDENCE", fill=PASS, font=get_font(FONT_MONO, 16))
    draw.text((88, H - 132), "Exit IP 185.246.188.212 · Leak Guard FAIL-CLOSED", fill=INK, font=get_font(FONT_MONO, 18))

    # Right column framed screenshot (x: 670..1856, y: 120..920)
    shot_path = MEDIA / scene["img"]
    if shot_path.exists():
        shot = Image.open(shot_path).convert("RGB")
        box_w, box_h = 1170, 770
        scale = min(box_w / shot.width, box_h / shot.height)
        nw, nh = int(shot.width * scale), int(shot.height * scale)
        shot_r = shot.resize((nw, nh), Image.LANCZOS)
        sx = 670 + (box_w - nw) // 2
        sy = 120 + (box_h - nh) // 2
        draw.rounded_rectangle([sx - 4, sy - 4, sx + nw + 4, sy + nh + 4], radius=12, fill=BORDER)
        canvas.paste(shot_r, (sx, sy))

    # Subtitle bar at bottom
    draw.rectangle([0, H - 72, W, H], fill=INK)
    sub_short = scene["narration"]
    if len(sub_short) > 135:
        sub_short = sub_short[:132].rsplit(" ", 1)[0] + "..."
    draw.text((64, H - 48), sub_short, fill=(243, 240, 234), font=get_font(FONT_REG, 22))

    canvas.save(out_png)

async def main():
    clip_paths = []
    for sc in SCENES:
        mp3 = MEDIA / f"audio_{sc['id']}.mp3"
        png = MEDIA / f"slide_{sc['id']}.png"
        clip = MEDIA / f"clip_{sc['id']}.mp4"
        await synth_audio(sc["narration"], mp3)
        dur = get_audio_duration(mp3) + 0.6
        render_slide(sc, png)
        cmd = [
            FFMPEG, "-y",
            "-loop", "1", "-t", f"{dur:.2f}", "-i", str(png),
            "-i", str(mp3),
            "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage",
            "-pix_fmt", "yuv420p", "-r", "30",
            "-c:a", "aac", "-b:a", "128k", "-shortest",
            str(clip),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        clip_paths.append(clip)
        print(f"Built {clip.name} ({dur:.1f}s)")

    concat_txt = MEDIA / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{c.name}'" for c in clip_paths), encoding="utf-8")
    final_mp4 = MEDIA / "mixgate_pitch_1080p.mp4"
    subprocess.run(
        [FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(final_mp4)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
    )
    print(f"FINAL VIDEO READY: {final_mp4} ({final_mp4.stat().st_size / 1024 / 1024:.2f} MB)")

asyncio.run(main())
