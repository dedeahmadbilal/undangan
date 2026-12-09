const CONFIG = {
  groom: {
    nickname: "Raka",
    fullName: "Raka Pratama, S.Kom.",
    parents: "Putra pertama dari Bpk. Hendra Wijaya & Ibu Siti Aminah"
  },
  bride: {
    nickname: "Nadia",
    fullName: "Nadia Putri Larasati, S.E.",
    parents: "Putri kedua dari Bpk. Ahmad Fauzi & Ibu Ratna Dewi"
  },
  event: {
    dateISO: "2026-12-27T08:00:00+07:00",
    displayDate: "Minggu, 27 Desember 2026",
    akadTime: "08.00 – 10.00 WIB",
    resepsiTime: "11.00 – 14.00 WIB",
    venueName: "Gedung Serbaguna Grand Melati",
    venueAddress: "Jl. Merdeka No. 45, Pangandaran, Jawa Barat",
    mapsUrl: "https://maps.google.com/?q=Pangandaran",
    calendarUrl: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Pernikahan+Raka+%26+Nadia&dates=20261227T010000Z/20261227T070000Z&details=Mohon+doa+restu+pada+acara+pernikahan+kami.&location=Gedung+Serbaguna+Grand+Melati"
  },
  media: {
    coverImage: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80",
    groomPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
    bridePhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=800&q=80"
    ],
    // Tempel URL langsung file .mp3 Nadhif Basalamah - Kota Ini Tak Sama Tanpamu di bawah ini:
    audioUrl: "https://github.com/dedeahmadbilal/undangan/raw/refs/heads/main/kota%20ini%20tak%20sama%20tanpamu.mp3",
    audioTitle: "Kota Ini Tak Sama Tanpamu",
    audioArtist: "Nadhif Basalamah"
  },
  gifts: [
    { bank: "Bank BCA", accountNumber: "1234567890", accountName: "Raka Pratama" },
    { bank: "Bank Mandiri", accountNumber: "0987654321", accountName: "Nadia Putri Larasati" }
  ]
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/^\/+|\/+$/g, "");

    if (pathname === "favicon.ico") {
      return new Response(null, { status: 204 });
    }

    // API Endpoint untuk RSVP & Ucapan (Cloudflare D1)
    if (pathname === "api/wishes") {
      if (!env || !env.DB) {
        return Response.json(
          { error: "Database D1 belum terhubung di wrangler.jsonc" },
          { status: 503 }
        );
      }

      if (request.method === "GET") {
        try {
          const { results } = await env.DB.prepare(
            "SELECT name, status, message, created_at FROM wishes ORDER BY id DESC LIMIT 100"
          ).all();
          return Response.json(results || []);
        } catch (err) {
          return Response.json([], { status: 200 });
        }
      }

      if (request.method === "POST") {
        try {
          const body = await request.json();
          const name = String(body.name || "").trim().slice(0, 80);
          const status = body.status === "Tidak Hadir" ? "Tidak Hadir" : "Hadir";
          const message = String(body.msg || "").trim().slice(0, 500);

          if (!name || !message) {
            return Response.json({ error: "Nama dan ucapan wajib diisi" }, { status: 400 });
          }

          await env.DB.prepare(
            "INSERT INTO wishes (name, status, message) VALUES (?, ?, ?)"
          ).bind(name, status, message).run();

          return Response.json({ success: true });
        } catch (err) {
          return Response.json({ error: "Gagal menyimpan ucapan" }, { status: 500 });
        }
      }

      return new Response("Method Not Allowed", { status: 405 });
    }

    // Halaman Generator Link Undangan (/generator)
    if (pathname.toLowerCase() === "generator") {
      return new Response(renderGeneratorHTML(url.origin), {
        headers: { "content-type": "text/html;charset=UTF-8" }
      });
    }

    // Ambil nama tamu dari slug (/budi-santoso) atau query (?to=Budi+Santoso)
    const queryGuest = url.searchParams.get("to");
    const rawSlug = queryGuest || pathname;
    const guestName = formatGuestName(rawSlug);

    return new Response(renderInvitationHTML(guestName, url.href), {
      headers: {
        "content-type": "text/html;charset=UTF-8",
        "cache-control": "public, max-age=60"
      }
    });
  }
};

function formatGuestName(raw) {
  if (!raw) return "Tamu Undangan";
  try {
    const decoded = decodeURIComponent(raw);
    const cleaned = decoded
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!cleaned) return "Tamu Undangan";

    const formatted = cleaned
      .split(" ")
      .map(function (word) {
        if (word.includes(".")) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");

    return escapeHtml(formatted);
  } catch (e) {
    return "Tamu Undangan";
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderInvitationHTML(guestName, currentUrl) {
  const title = "Undangan Pernikahan " + CONFIG.groom.nickname + " & " + CONFIG.bride.nickname;
  const description = "Kepada Yth. " + guestName + " — Kami mengundang Anda untuk hadir pada hari bahagia kami, " + CONFIG.event.displayDate + ".";
  const inputDefaultValue = guestName === "Tamu Undangan" ? "" : guestName;

  const galleryHtml = CONFIG.media.gallery
    .map(function (src) {
      return '<img src="' + escapeHtml(src) + '" alt="Galeri Prewedding" loading="lazy" />';
    })
    .join("");

  const giftsHtml = CONFIG.gifts
    .map(function (g) {
      return (
        '<div class="gift-card">' +
          '<div>' +
            '<p style="font-size: 0.8rem; opacity: 0.85;">' + escapeHtml(g.bank) + '</p>' +
            '<p style="font-size: 1.35rem; font-weight: 700; letter-spacing: 0.05em; margin: 0.15rem 0;">' + escapeHtml(g.accountNumber) + '</p>' +
            '<p style="font-size: 0.85rem; opacity: 0.9;">a.n. ' + escapeHtml(g.accountName) + '</p>' +
          '</div>' +
          '<button type="button" class="btn-copy" onclick="copyText(\'' + escapeHtml(g.accountNumber) + '\')">Salin No. Rek</button>' +
        '</div>'
      );
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id" class="scroll-smooth">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} | ${guestName}</title>
  <meta name="description" content="${escapeHtml(description)}" />

  <!-- Dynamic Open Graph untuk WhatsApp & Media Sosial -->
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(currentUrl)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(CONFIG.media.coverImage)}" />

  <!-- Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600&display=swap" rel="stylesheet">

  <style>
    :root {
      --bg: #FAF8F5;
      --surface: #FFFFFF;
      --sage: #5F6F52;
      --sage-dark: #435039;
      --sage-light: #E9EDE4;
      --gold: #B99470;
      --text: #2C2C2C;
      --muted: #6E6D6B;
      --border: #E6E1D8;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.6;
      overflow-x: hidden;
    }
    body.locked { overflow: hidden; height: 100vh; }

    h1, h2, h3, .serif { font-family: 'Cormorant Garamond', serif; }

    /* Cover / Sampul Depan */
    #cover {
      position: fixed;
      inset: 0;
      z-index: 999;
      background: linear-gradient(to bottom, rgba(25, 28, 22, 0.55), rgba(25, 28, 22, 0.85)),
                  url('${escapeHtml(CONFIG.media.coverImage)}') center/cover no-repeat;
      color: #FFF;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      padding: 3.5rem 1.5rem;
      transition: transform 0.85s cubic-bezier(0.77, 0, 0.175, 1), opacity 0.85s ease;
    }
    #cover.opened {
      transform: translateY(-100%);
      opacity: 0;
      pointer-events: none;
    }
    .guest-box {
      background: rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 1.25rem 2rem;
      border-radius: 16px;
      max-width: 390px;
      width: 100%;
    }
    .btn-open {
      margin-top: 1.25rem;
      background: var(--gold);
      color: #FFF;
      border: none;
      padding: 0.85rem 1.8rem;
      border-radius: 999px;
      font-family: inherit;
      font-weight: 600;
      font-size: 0.92rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      box-shadow: 0 10px 25px rgba(0,0,0,0.25);
      transition: transform 0.2s, background 0.2s;
    }
    .btn-open:hover { background: #a6805c; transform: translateY(-2px); }

    /* Layout & Section */
    .container {
      max-width: 680px;
      margin: 0 auto;
      padding: 0 1.25rem;
    }
    section { padding: 4.5rem 0; }
    .section-tag {
      text-transform: uppercase;
      letter-spacing: 0.2em;
      font-size: 0.72rem;
      color: var(--sage);
      font-weight: 600;
      display: block;
      margin-bottom: 0.4rem;
    }
    .section-title {
      font-size: clamp(2rem, 5vw, 2.75rem);
      font-weight: 600;
      color: var(--sage-dark);
      line-height: 1.15;
      margin-bottom: 1rem;
    }
    .text-center { text-align: center; }

    /* Hero Section */
    .hero {
      min-height: 92vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      background: radial-gradient(circle at top, var(--sage-light) 0%, var(--bg) 70%);
      padding: 4rem 1.25rem;
    }
    .hero-frame {
      width: 240px;
      height: 310px;
      border-radius: 140px 140px 24px 24px;
      overflow: hidden;
      border: 6px solid var(--surface);
      box-shadow: 0 20px 40px rgba(67, 80, 57, 0.14);
      margin: 1.5rem auto;
    }
    .hero-frame img { width: 100%; height: 100%; object-fit: cover; }

    /* Countdown */
    .countdown {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 0.75rem;
      max-width: 420px;
      margin: 1.75rem auto 0;
    }
    .cd-item {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 0.85rem 0.5rem;
    }
    .cd-num {
      font-family: 'Cormorant Garamond', serif;
      font-size: 1.85rem;
      font-weight: 700;
      color: var(--sage-dark);
      line-height: 1;
    }
    .cd-label { font-size: 0.72rem; color: var(--muted); margin-top: 0.25rem; }

    /* Couple Cards */
    .couple-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 2rem;
      margin-top: 2rem;
    }
    @media (min-width: 600px) {
      .couple-grid { grid-template-columns: 1fr 1fr; }
    }
    .couple-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 2rem 1.5rem;
      text-align: center;
    }
    .couple-avatar {
      width: 130px;
      height: 130px;
      border-radius: 50%;
      object-fit: cover;
      border: 4px solid var(--sage-light);
      margin-bottom: 1rem;
    }

    /* Event Cards */
    .event-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 2rem 1.5rem;
      margin-top: 1.25rem;
      text-align: center;
      box-shadow: 0 8px 24px rgba(0,0,0,0.03);
    }
    .btn-outline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      margin-top: 1rem;
      padding: 0.7rem 1.35rem;
      border-radius: 999px;
      border: 1px solid var(--sage);
      color: var(--sage-dark);
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 600;
      transition: all 0.2s;
    }
    .btn-outline:hover { background: var(--sage); color: #FFF; }

    /* Gallery */
    .gallery-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.85rem;
      margin-top: 1.5rem;
    }
    .gallery-grid img {
      width: 100%;
      height: 220px;
      object-fit: cover;
      border-radius: 14px;
      transition: transform 0.3s;
    }
    .gallery-grid img:hover { transform: scale(1.02); }

    /* Gift / Amplop Digital */
    .gift-card {
      background: linear-gradient(135deg, var(--sage-dark), var(--sage));
      color: #FFF;
      border-radius: 18px;
      padding: 1.5rem;
      margin-top: 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }
    .btn-copy {
      background: rgba(255,255,255,0.2);
      border: 1px solid rgba(255,255,255,0.35);
      color: #FFF;
      padding: 0.55rem 1rem;
      border-radius: 10px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-copy:hover { background: rgba(255,255,255,0.3); }

    /* Form RSVP & Ucapan */
    .rsvp-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 1.75rem;
      margin-top: 1.5rem;
    }
    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; font-size: 0.85rem; font-weight: 500; margin-bottom: 0.35rem; }
    .form-control {
      width: 100%;
      padding: 0.75rem 1rem;
      border: 1px solid var(--border);
      border-radius: 12px;
      font-family: inherit;
      font-size: 0.92rem;
      background: var(--bg);
    }
    .btn-primary {
      width: 100%;
      background: var(--sage);
      color: #FFF;
      border: none;
      padding: 0.85rem;
      border-radius: 12px;
      font-weight: 600;
      font-size: 0.95rem;
      cursor: pointer;
    }
    .btn-primary:hover { background: var(--sage-dark); }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }

    .wish-list { margin-top: 1.5rem; display: flex; flex-direction: column; gap: 0.85rem; max-height: 420px; overflow-y: auto; }
    .wish-item {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1rem 1.25rem;
    }
    .badge {
      display: inline-block;
      font-size: 0.7rem;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      background: var(--sage-light);
      color: var(--sage-dark);
      font-weight: 600;
      margin-left: 0.4rem;
    }

    /* Floating Music Player Pill */
    .music-pill {
      position: fixed;
      bottom: 1.25rem;
      right: 1.25rem;
      z-index: 90;
      background: rgba(67, 80, 57, 0.92);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      color: #FFF;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 999px;
      padding: 0.45rem 0.95rem 0.45rem 0.5rem;
      box-shadow: 0 8px 24px rgba(0,0,0,0.22);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      max-width: 245px;
    }
    .music-icon {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--gold);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 0.95rem;
    }
    .music-meta {
      overflow: hidden;
      text-align: left;
      line-height: 1.2;
    }
    .music-title {
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .music-artist {
      font-size: 0.65rem;
      opacity: 0.8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .spin { animation: spin 6s linear infinite; }
    @keyframes spin { 100% { transform: rotate(360deg); } }

    /* Toast */
    #toast {
      position: fixed;
      bottom: 5rem;
      left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #222;
      color: #FFF;
      padding: 0.65rem 1.25rem;
      border-radius: 999px;
      font-size: 0.85rem;
      opacity: 0;
      pointer-events: none;
      transition: all 0.3s;
      z-index: 1000;
    }
    #toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    footer {
      text-align: center;
      padding: 3rem 1.25rem 5.5rem;
      background: var(--sage-light);
      color: var(--sage-dark);
    }
  </style>
</head>
<body class="locked">

  <!-- SAMPUL UNDANGAN -->
  <div id="cover">
    <div>
      <p style="letter-spacing: 0.25em; font-size: 0.75rem; text-transform: uppercase; opacity: 0.85;">The Wedding of</p>
      <h1 style="font-size: clamp(2.8rem, 8vw, 4.2rem); font-weight: 600; margin-top: 0.35rem;">
        ${escapeHtml(CONFIG.groom.nickname)} &amp; ${escapeHtml(CONFIG.bride.nickname)}
      </h1>
      <p style="font-size: 0.95rem; opacity: 0.9;">${escapeHtml(CONFIG.event.displayDate)}</p>
    </div>

    <div class="guest-box">
      <p style="font-size: 0.8rem; opacity: 0.85;">Kepada Yth. Bapak/Ibu/Saudara/i:</p>
      <h2 style="font-size: 1.65rem; margin: 0.35rem 0; font-weight: 600;">${guestName}</h2>
      <p style="font-size: 0.75rem; opacity: 0.75;">Mohon maaf apabila ada kesalahan penulisan nama/gelar</p>
      <button type="button" class="btn-open" onclick="openInvitation()">
        <span>&#9993;</span> Buka Undangan
      </button>
    </div>
  </div>

  <!-- AUDIO BACKSOUND: NADIF BASALAMAH - KOTA INI TAK SAMA TANPAMU -->
  <audio id="bgMusic" loop preload="none">
    <source src="${escapeHtml(CONFIG.media.audioUrl)}" type="audio/mpeg">
  </audio>
  <button type="button" id="musicToggle" class="music-pill" onclick="toggleMusic()" title="Putar / Jeda Lagu">
    <div id="musicDisc" class="music-icon">&#9835;</div>
    <div class="music-meta">
      <div class="music-title">${escapeHtml(CONFIG.media.audioTitle)}</div>
      <div class="music-artist">${escapeHtml(CONFIG.media.audioArtist)}</div>
    </div>
  </button>

  <!-- HERO -->
  <header class="hero">
    <span class="section-tag">Save The Date</span>
    <h1 class="section-title" style="font-size: clamp(2.6rem, 7vw, 3.8rem);">
      ${escapeHtml(CONFIG.groom.nickname)} &amp; ${escapeHtml(CONFIG.bride.nickname)}
    </h1>
    <div class="hero-frame">
      <img src="${escapeHtml(CONFIG.media.coverImage)}" alt="Foto Mempelai" />
    </div>
    <p style="max-width: 480px; color: var(--muted); font-size: 0.95rem;">
      “Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu isteri-isteri dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya.”
    </p>
    <p style="font-weight: 600; color: var(--sage-dark); margin-top: 0.4rem; font-size: 0.85rem;">(QS. Ar-Rum: 21)</p>

    <!-- COUNTDOWN -->
    <div class="countdown" id="countdown">
      <div class="cd-item"><div class="cd-num" id="days">00</div><div class="cd-label">Hari</div></div>
      <div class="cd-item"><div class="cd-num" id="hours">00</div><div class="cd-label">Jam</div></div>
      <div class="cd-item"><div class="cd-num" id="minutes">00</div><div class="cd-label">Menit</div></div>
      <div class="cd-item"><div class="cd-num" id="seconds">00</div><div class="cd-label">Detik</div></div>
    </div>
  </header>

  <!-- MEMPELAI -->
  <section>
    <div class="container text-center">
      <span class="section-tag">Assalamu’alaikum Wr. Wb.</span>
      <h2 class="section-title">Mempelai Berbahagia</h2>
      <p style="color: var(--muted); font-size: 0.92rem;">
        Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami:
      </p>

      <div class="couple-grid">
        <div class="couple-card">
          <img src="${escapeHtml(CONFIG.media.groomPhoto)}" alt="${escapeHtml(CONFIG.groom.nickname)}" class="couple-avatar" />
          <h3 style="font-size: 1.75rem; color: var(--sage-dark);">${escapeHtml(CONFIG.groom.fullName)}</h3>
          <p style="font-size: 0.85rem; color: var(--muted); margin-top: 0.4rem;">${escapeHtml(CONFIG.groom.parents)}</p>
        </div>
        <div class="couple-card">
          <img src="${escapeHtml(CONFIG.media.bridePhoto)}" alt="${escapeHtml(CONFIG.bride.nickname)}" class="couple-avatar" />
          <h3 style="font-size: 1.75rem; color: var(--sage-dark);">${escapeHtml(CONFIG.bride.fullName)}</h3>
          <p style="font-size: 0.85rem; color: var(--muted); margin-top: 0.4rem;">${escapeHtml(CONFIG.bride.parents)}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- RANGKAIAN ACARA -->
  <section style="background: var(--surface); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
    <div class="container text-center">
      <span class="section-tag">Waktu &amp; Tempat</span>
      <h2 class="section-title">Rangkaian Acara</h2>

      <div class="event-card" style="background: var(--bg);">
        <h3 style="font-size: 1.8rem; color: var(--sage-dark);">Akad Nikah</h3>
        <p style="font-weight: 600; margin-top: 0.5rem;">${escapeHtml(CONFIG.event.displayDate)}</p>
        <p style="color: var(--sage); font-weight: 500;">Pukul ${escapeHtml(CONFIG.event.akadTime)}</p>
        <p style="margin-top: 0.75rem; font-weight: 600;">${escapeHtml(CONFIG.event.venueName)}</p>
        <p style="font-size: 0.88rem; color: var(--muted);">${escapeHtml(CONFIG.event.venueAddress)}</p>
      </div>

      <div class="event-card" style="background: var(--bg);">
        <h3 style="font-size: 1.8rem; color: var(--sage-dark);">Resepsi Pernikahan</h3>
        <p style="font-weight: 600; margin-top: 0.5rem;">${escapeHtml(CONFIG.event.displayDate)}</p>
        <p style="color: var(--sage); font-weight: 500;">Pukul ${escapeHtml(CONFIG.event.resepsiTime)}</p>
        <p style="margin-top: 0.75rem; font-weight: 600;">${escapeHtml(CONFIG.event.venueName)}</p>
        <p style="font-size: 0.88rem; color: var(--muted);">${escapeHtml(CONFIG.event.venueAddress)}</p>
        <div style="display: flex; gap: 0.65rem; justify-content: center; flex-wrap: wrap; margin-top: 0.5rem;">
          <a href="${escapeHtml(CONFIG.event.mapsUrl)}" target="_blank" rel="noopener" class="btn-outline">Buka Google Maps</a>
          <a href="${escapeHtml(CONFIG.event.calendarUrl)}" target="_blank" rel="noopener" class="btn-outline">Simpan Kalender</a>
        </div>
      </div>
    </div>
  </section>

  <!-- GALERI -->
  <section>
    <div class="container text-center">
      <span class="section-tag">Momen Bahagia</span>
      <h2 class="section-title">Galeri Foto</h2>
      <div class="gallery-grid">
        ${galleryHtml}
      </div>
    </div>
  </section>

  <!-- AMPLOP DIGITAL -->
  <section style="background: var(--surface); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);">
    <div class="container">
      <div class="text-center">
        <span class="section-tag">Tanda Kasih</span>
        <h2 class="section-title">Amplop Digital</h2>
        <p style="color: var(--muted); font-size: 0.9rem;">
          Doa restu Anda merupakan karunia yang sangat berarti bagi kami. Namun jika memberi adalah ungkapan tanda kasih, Anda dapat mengirimkannya melalui:
        </p>
      </div>
      ${giftsHtml}
    </div>
  </section>

  <!-- RSVP & UCAPAN -->
  <section>
    <div class="container">
      <div class="text-center">
        <span class="section-tag">Konfirmasi &amp; Doa</span>
        <h2 class="section-title">RSVP &amp; Ucapan</h2>
      </div>

      <div class="rsvp-box">
        <form id="wishForm" onsubmit="submitWish(event)">
          <div class="form-group">
            <label for="senderName">Nama Lengkap</label>
            <input type="text" id="senderName" class="form-control" value="${inputDefaultValue}" placeholder="Masukkan nama Anda" required />
          </div>
          <div class="form-group">
            <label for="attendance">Konfirmasi Kehadiran</label>
            <select id="attendance" class="form-control">
              <option value="Hadir">InsyaAllah Hadir</option>
              <option value="Tidak Hadir">Maaf, Berhalangan Hadir</option>
            </select>
          </div>
          <div class="form-group">
            <label for="message">Ucapan &amp; Doa Restu</label>
            <textarea id="message" rows="3" class="form-control" placeholder="Tuliskan doa terbaik untuk kedua mempelai..." required></textarea>
          </div>
          <button type="submit" id="submitBtn" class="btn-primary">Kirim Ucapan</button>
        </form>

        <div class="wish-list" id="wishList"></div>
      </div>
    </div>
  </section>

  <footer>
    <p style="font-size: 0.9rem;">Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu.</p>
    <h2 style="font-size: 2.2rem; margin: 0.75rem 0;">${escapeHtml(CONFIG.groom.nickname)} &amp; ${escapeHtml(CONFIG.bride.nickname)}</h2>
    <p style="font-size: 0.8rem; opacity: 0.8;">Wassalamu’alaikum Wr. Wb.</p>
  </footer>

  <div id="toast">Tersalin!</div>

  <script>
    var bgMusic = document.getElementById('bgMusic');
    var musicDisc = document.getElementById('musicDisc');
    var isPlaying = false;

    function openInvitation() {
      document.getElementById('cover').classList.add('opened');
      document.body.classList.remove('locked');
      bgMusic.play().then(function () {
        isPlaying = true;
        musicDisc.classList.add('spin');
      }).catch(function () {
        isPlaying = false;
      });
    }

    function toggleMusic() {
      if (isPlaying) {
        bgMusic.pause();
        musicDisc.classList.remove('spin');
        isPlaying = false;
      } else {
        bgMusic.play().then(function () {
          musicDisc.classList.add('spin');
          isPlaying = true;
        }).catch(function () {
          showToast('File audio MP3 belum diatur atau gagal diputar.');
        });
      }
    }

    // Countdown Timer
    var targetDate = new Date("${escapeHtml(CONFIG.event.dateISO)}").getTime();
    setInterval(function () {
      var now = new Date().getTime();
      var diff = Math.max(0, targetDate - now);
      document.getElementById('days').innerText = String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0');
      document.getElementById('hours').innerText = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
      document.getElementById('minutes').innerText = String(Math.floor((diff / 1000 / 60) % 60)).padStart(2, '0');
      document.getElementById('seconds').innerText = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
    }, 1000);

    // Copy Rekening
    function copyText(text) {
      navigator.clipboard.writeText(text);
      showToast('Nomor rekening berhasil disalin!');
    }

    function showToast(msg) {
      var toast = document.getElementById('toast');
      toast.innerText = msg;
      toast.classList.add('show');
      setTimeout(function () {
        toast.classList.remove('show');
      }, 2500);
    }

    function safeText(str) {
      var div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    // Ambil ucapan dari Cloudflare D1
    async function renderWishes() {
      var list = document.getElementById('wishList');
      list.innerHTML = '<p style="text-align:center; color:var(--muted); font-size:0.85rem;">Memuat ucapan...</p>';
      try {
        var res = await fetch('/api/wishes');
        var data = await res.json();

        if (!Array.isArray(data) || data.length === 0) {
          list.innerHTML = '<p style="text-align:center; color:var(--muted); font-size:0.85rem;">Belum ada ucapan. Jadilah yang pertama mengirim doa!</p>';
          return;
        }

        list.innerHTML = data.map(function (w) {
          return (
            '<div class="wish-item">' +
              '<div style="font-weight: 600; font-size: 0.9rem;">' +
                safeText(w.name) + ' <span class="badge">' + safeText(w.status) + '</span>' +
              '</div>' +
              '<p style="font-size: 0.86rem; color: var(--muted); margin-top: 0.3rem;">' + safeText(w.message) + '</p>' +
            '</div>'
          );
        }).join('');
      } catch (err) {
        list.innerHTML = '<p style="text-align:center; color:var(--muted); font-size:0.85rem;">Ucapan belum tersedia.</p>';
      }
    }

    // Kirim ucapan ke Cloudflare D1
    async function submitWish(e) {
      e.preventDefault();
      var btn = document.getElementById('submitBtn');
      var name = document.getElementById('senderName').value.trim();
      var status = document.getElementById('attendance').value;
      var msg = document.getElementById('message').value.trim();
      if (!name || !msg) return;

      btn.disabled = true;
      btn.innerText = 'Mengirim...';

      try {
        var res = await fetch('/api/wishes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name, status: status, msg: msg })
        });

        if (res.ok) {
          document.getElementById('message').value = '';
          await renderWishes();
          showToast('Terima kasih atas ucapan dan konfirmasinya!');
        } else {
          var errData = await res.json().catch(function () { return {}; });
          showToast(errData.error || 'Gagal mengirim ucapan.');
        }
      } catch (err) {
        showToast('Terjadi kesalahan jaringan.');
      } finally {
        btn.disabled = false;
        btn.innerText = 'Kirim Ucapan';
      }
    }

    renderWishes();
  </script>
</body>
</html>`;
}

function renderGeneratorHTML(origin) {
  const coupleLabel = escapeHtml(CONFIG.groom.nickname + " & " + CONFIG.bride.nickname);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Generator Link Undangan - ${coupleLabel}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #FAF8F5; color: #2C2C2C; padding: 2rem 1rem; margin: 0; }
    .card { max-width: 540px; margin: 0 auto; background: #FFF; padding: 2rem; border-radius: 16px; border: 1px solid #E6E1D8; box-shadow: 0 8px 24px rgba(0,0,0,0.04); }
    h2 { margin-top: 0; color: #435039; }
    input { width: 100%; padding: 0.8rem 1rem; border: 1px solid #CCC; border-radius: 10px; margin: 0.5rem 0 1rem; font-size: 0.95rem; box-sizing: border-box; }
    .btn-row { display: flex; gap: 0.6rem; flex-wrap: wrap; margin-top: 1rem; }
    button { background: #5F6F52; color: #FFF; border: none; padding: 0.75rem 1.25rem; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 0.9rem; }
    button.wa { background: #25D366; }
    .result { background: #F2F4EF; padding: 1rem; border-radius: 10px; word-break: break-all; font-size: 0.9rem; border: 1px solid #DCE2D5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Generator Link Tamu Undangan</h2>
    <p style="color:#666; font-size:0.9rem; line-height:1.5;">Ketik nama tamu untuk membuat slug URL dan teks pengantar WhatsApp otomatis.</p>
    <label for="guestInput" style="font-size:0.85rem; font-weight:600;">Nama Tamu Undangan</label>
    <input type="text" id="guestInput" placeholder="Contoh: Budi Santoso & Keluarga" oninput="generate()" />
    <div class="result" id="linkOutput">${escapeHtml(origin)}/tamu-undangan</div>
    <div class="btn-row">
      <button type="button" onclick="copyLink()">Salin Link</button>
      <button type="button" class="wa" onclick="shareWA()">Kirim ke WhatsApp</button>
    </div>
  </div>

  <script>
    var originUrl = "${escapeHtml(origin)}";
    var coupleName = "${coupleLabel}";

    function toSlug(str) {
      return str.trim().toLowerCase()
        .replace(/[^a-z0-9\\s.-]/g, '')
        .replace(/\\s+/g, '-');
    }

    function generate() {
      var val = document.getElementById('guestInput').value;
      var slug = toSlug(val) || 'tamu-undangan';
      document.getElementById('linkOutput').innerText = originUrl + '/' + slug;
    }

    function copyLink() {
      var link = document.getElementById('linkOutput').innerText;
      navigator.clipboard.writeText(link);
      alert('Link undangan berhasil disalin!');
    }

    function shareWA() {
      var name = document.getElementById('guestInput').value.trim() || 'Bapak/Ibu/Saudara/i';
      var link = document.getElementById('linkOutput').innerText;
      var text = 'Kepada Yth. *' + name + '*\\n\\n' +
        'Tanpa mengurangi rasa hormat, perkenankan kami mengundang Anda untuk hadir pada acara pernikahan kami *' + coupleName + '*.\\n\\n' +
        'Info lengkap & lokasi acara:\\n' + link + '\\n\\n' +
        'Merupakan suatu kehormatan bagi kami apabila Anda berkenan hadir. Terima kasih.';
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  </script>
</body>
</html>`;
}
