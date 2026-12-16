(function () {
  const keycap = document.getElementById('demoKeycap');
  const lines = ['line2', 'line3', 'line4', 'line5', 'line6', 'line7'].map((id) =>
    document.getElementById(id)
  );
  const output = document.getElementById('demoOutput');

  function resetDemo() {
    lines.forEach((el) => el && el.classList.add('hidden'));
    if (output) output.classList.add('hidden');
    if (keycap) keycap.textContent = 'Comment ready';
  }

  function runSequence() {
    resetDemo();

    const steps = [
      { delay: 800, action: () => (keycap.textContent = 'Ctrl+Alt+Q (Fetching...)') },
      { delay: 1700, action: () => { keycap.textContent = 'Ctrl+Enter'; lines[0].classList.remove('hidden'); } },
      { delay: 2400, action: () => { keycap.textContent = 'Ctrl+Enter'; lines[1].classList.remove('hidden'); } },
      { delay: 3100, action: () => { keycap.textContent = 'Ctrl+Enter'; lines[2].classList.remove('hidden'); } },
      { delay: 3800, action: () => { keycap.textContent = 'Ctrl+Alt+A (All)'; lines.slice(3).forEach((el) => el.classList.remove('hidden')); } },
      { delay: 4700, action: () => { keycap.textContent = 'Ctrl+Alt+R (Run C)'; output.classList.remove('hidden'); } }
    ];

    steps.forEach((step) => setTimeout(step.action, step.delay));
  }

  runSequence();
  setInterval(runSequence, 8000);

  function attachCopyHandler(btn, getText, defaultLabel) {
    btn.addEventListener('click', function () {
      const text = getText();
      if (!text) return;
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = 'Copied!';
        setTimeout(function () {
          btn.textContent = defaultLabel;
        }, 1800);
      });
    });
  }

  document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
    const targetId = btn.getAttribute('data-copy-target');
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (targetEl) {
      attachCopyHandler(btn, function () {
        return (targetEl.textContent || '').trim();
      }, btn.textContent || 'Copy');
    }
  });

  document.querySelectorAll('[data-copy-href]').forEach(function (btn) {
    const linkId = btn.getAttribute('data-copy-href');
    const linkEl = linkId ? document.getElementById(linkId) : null;
    if (linkEl) {
      attachCopyHandler(btn, function () {
        return linkEl.href || '';
      }, btn.textContent || 'Copy');
    }
  });

  const adminSection = document.getElementById('admin');
  const adminToggleBtn = document.getElementById('adminToggleBtn');
  const adminLock = document.getElementById('adminLock');
  const adminPasswordInput = document.getElementById('adminPasswordInput');
  const adminError = document.getElementById('adminError');
  const adminContent = document.getElementById('adminContent');
  const adminLockBtn = document.getElementById('adminLockBtn');

  if (adminToggleBtn && adminSection) {
    adminToggleBtn.addEventListener('click', function (e) {
      e.preventDefault();
      const isHidden = adminSection.classList.toggle('hidden');
      if (!isHidden) {
        adminSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (adminPasswordInput && !adminLock.classList.contains('hidden')) {
          adminPasswordInput.focus();
        }
      }
    });
  }

  const adminApiKey = document.getElementById('adminApiKey');
  const encryptedPayload = {
    salt: '5wFLLKiVexjqqbMEJfA/Ew==',
    iv: 'MAFfNtuYf2JyHHb6',
    data: 'tVkgwqKU0dol+qG1dTDAsFMOfLf0/zzXQWXB/65Uhn8kucLyQVg/+HGdtDuj8VjfK0TbSr3brJy2ymqVQi4QYWAeAc9y'
  };

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function decryptApiKey(password) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: b64ToBytes(encryptedPayload.salt),
        iterations: 100000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(encryptedPayload.iv) },
      aesKey,
      b64ToBytes(encryptedPayload.data)
    );
    return new TextDecoder().decode(decrypted);
  }

  if (adminLock && adminPasswordInput && adminContent && adminApiKey) {
    adminLock.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        const key = await decryptApiKey(adminPasswordInput.value);
        adminApiKey.textContent = key;
        adminLock.classList.add('hidden');
        adminContent.classList.remove('hidden');
        if (adminError) adminError.classList.add('hidden');
        adminPasswordInput.value = '';
      } catch (_) {
        if (adminError) adminError.classList.remove('hidden');
      }
    });
  }

  if (adminLockBtn && adminLock && adminContent && adminApiKey) {
    adminLockBtn.addEventListener('click', function () {
      adminApiKey.textContent = '';
      adminContent.classList.add('hidden');
      adminLock.classList.remove('hidden');
    });
  }
})();
