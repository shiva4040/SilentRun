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
    adminToggleBtn.addEventListener('click', function () {
      const isHidden = adminSection.classList.toggle('hidden');
      if (!isHidden) {
        adminSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (adminPasswordInput && !adminLock.classList.contains('hidden')) {
          adminPasswordInput.focus();
        }
      }
    });
  }

  if (adminLock && adminPasswordInput && adminContent) {
    adminLock.addEventListener('submit', function (e) {
      e.preventDefault();
      if (adminPasswordInput.value === 'Shiva8052') {
        adminLock.classList.add('hidden');
        adminContent.classList.remove('hidden');
        if (adminError) adminError.classList.add('hidden');
        adminPasswordInput.value = '';
      } else {
        if (adminError) adminError.classList.remove('hidden');
      }
    });
  }

  if (adminLockBtn && adminLock && adminContent) {
    adminLockBtn.addEventListener('click', function () {
      adminContent.classList.add('hidden');
      adminLock.classList.remove('hidden');
    });
  }
})();
