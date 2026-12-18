// 출시 알림 신청 폼. 같은 출처의 /api/notify 로 이메일을 보낸다.
const ENDPOINT = "/api/notify";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// paxo.co.kr, Vercel 미리보기, 로컬 개발 서버에서만 실제로 전송한다.
const LIVE = /(^|\.)paxo\.co\.kr$|\.vercel\.app$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);

const MESSAGES = {
  ok: "신청됐어요. 출시되는 날 메일로 알려드릴게요.",
  invalid: "이메일 주소를 다시 확인해 주세요.",
  rate: "잠시 후에 다시 시도해 주세요.",
  fail: "신청을 저장하지 못했어요. 잠시 후에 다시 시도해 주세요.",
  preview: "미리보기 화면이라 실제로 저장되지는 않아요. 배포된 사이트에서는 이 자리에 신청 완료 안내가 나옵니다.",
};

function setMessage(form, kind, text) {
  const el = form.querySelector(".notify-msg");
  el.textContent = text;
  el.className = "notify-msg " + kind;
}

async function submit(form) {
  const input = form.querySelector('input[type="email"]');
  const button = form.querySelector("button");
  const email = input.value.trim();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    setMessage(form, "err", MESSAGES.invalid);
    input.focus();
    return;
  }
  if (!LIVE) {
    setMessage(form, "ok", MESSAGES.preview);
    return;
  }
  button.disabled = true;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, company: form.querySelector(".hp").value }),
    });
    if (res.ok) {
      setMessage(form, "ok", MESSAGES.ok);
      form.reset();
    } else if (res.status === 400) {
      setMessage(form, "err", MESSAGES.invalid);
    } else if (res.status === 429) {
      setMessage(form, "err", MESSAGES.rate);
    } else {
      setMessage(form, "err", MESSAGES.fail);
    }
  } catch {
    setMessage(form, "err", MESSAGES.fail);
  } finally {
    button.disabled = false;
  }
}

for (const form of document.querySelectorAll("form.notify")) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit(form);
  });
}
