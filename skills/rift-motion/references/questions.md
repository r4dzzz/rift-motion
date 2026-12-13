# Asking for a reference

Ask in the user's language. Keep the first question easy to answer and do not make the user fill out a long form. A question is a real interaction, never a simulated transcript with predicted answers.

## Indonesian example

User — “Buat video launch aplikasi saya 20 detik, SFX saja.”

Agent — “Ada contoh gerakan yang ingin diikuti? Bisa kirim link video, unggah file atau tulis path lokal. Kalau mau saya rancang sendiri, pilih konsep orisinal.”

| Response | Next action |
| --- | --- |
| A link, attachment, or path | Resolve and inspect the actual clip. Keep the 20-second cap and SFX-only instruction. |
| “Kirim link” without a URL | Ask “Boleh tempel tautan videonya di sini?” Wait for it. |
| “Saya unggah nanti” | Acknowledge that the file is pending. Do not repeat the menu or start a speculative render. |
| “Konsep orisinal”, “tanpa referensi”, “bebas, kamu tentukan” | Proceed with original direction. If the product cannot be identified from context, ask for its name or asset folder. |
| A product site or still image only | Use it for branding. Ask whether there is a motion clip or whether to create original movement from that asset. |
| “Pakai yang tadi” with two relevant videos | Name the two recognizable alternatives and ask which defines timing. |
| A private or broken video link | Try an available user-supplied copy. If none works, ask for a playable file, accessible replacement or permission to proceed with an original concept. |

## English example

“Which motion reference should I follow? Paste a video URL, attach a clip or give a local path, or choose an original concept.”

## Carry the answer forward

Keep an internal note of the chosen reference, replacement assets, duration or aspect constraints, and sound instructions for this project. Reuse it for the next revision. Ask about another field only when a real dependency remains. If the user says “I just attached it”, inspect the new attachment before asking again.

For a literal source match the video is necessary. If it cannot be obtained, be candid about the limitation. For a user-chosen original concept, follow the original workflow and omit source comparison. Never use credentials pasted into chat or request access tokens as part of the brief.
