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

  const copyBtn = document.getElementById('copyInstallBtn');
  const installCmd = document.getElementById('installCmd');
  if (copyBtn && installCmd) {
    copyBtn.addEventListener('click', function () {
      navigator.clipboard.writeText(installCmd.textContent || '').then(function () {
        copyBtn.textContent = 'Copied!';
        setTimeout(function () {
          copyBtn.textContent = 'Copy';
        }, 1800);
      });
    });
  }
})();
