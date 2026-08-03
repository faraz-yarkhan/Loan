(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var inputText = $('inputText');
  var fileInput = $('fileInput');
  var fileName = $('fileName');
  var maskBtn = $('maskBtn');
  var clearBtn = $('clearBtn');
  var resultPanel = $('resultPanel');
  var outputText = $('outputText');
  var stats = $('stats');
  var copyBtn = $('copyBtn');
  var downloadBtn = $('downloadBtn');
  var copyStatus = $('copyStatus');

  var loadedFile = null; // { name }

  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      inputText.value = String(reader.result);
      loadedFile = { name: file.name };
      fileName.textContent = 'Loaded: ' + file.name;
    };
    reader.onerror = function () {
      fileName.textContent = 'Could not read that file.';
    };
    reader.readAsText(file);
  });

  clearBtn.addEventListener('click', function () {
    inputText.value = '';
    fileInput.value = '';
    loadedFile = null;
    fileName.textContent = '';
    resultPanel.hidden = true;
    copyStatus.textContent = '';
  });

  maskBtn.addEventListener('click', function () {
    var text = inputText.value;
    if (!text) {
      resultPanel.hidden = true;
      return;
    }
    var result = window.IPMasker.maskText(text);
    outputText.value = result.output;
    var total = result.ipv4Count + result.ipv6Count;
    stats.textContent = total === 0
      ? 'No IP addresses found.'
      : 'Masked ' + result.ipv4Count + ' IPv4 and ' + result.ipv6Count + ' IPv6 address' + (total === 1 ? '' : 'es') + '.';
    resultPanel.hidden = false;
    copyStatus.textContent = '';
  });

  copyBtn.addEventListener('click', function () {
    if (!outputText.value) return;
    var done = function () {
      copyStatus.textContent = 'Copied.';
      setTimeout(function () { copyStatus.textContent = ''; }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(outputText.value).then(done, function () {
        copyStatus.textContent = 'Could not copy — select and copy manually.';
      });
    } else {
      outputText.select();
      document.execCommand('copy');
      done();
    }
  });

  downloadBtn.addEventListener('click', function () {
    if (!outputText.value) return;
    var name = loadedFile ? 'masked-' + loadedFile.name : 'masked-output.txt';
    var blob = new Blob([outputText.value], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
})();
