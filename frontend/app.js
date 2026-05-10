/* ========================================
   STD Order Portal — Application Logic
   ======================================== */

(function() {
  'use strict';

  // ─── Config ───────────────────────────────────────────────
  const API_BASE = import.meta?.env?.VITE_API_URL || '/api';
  const MAX_FILES = 5;
  const MAX_FILE_SIZE = 300 * 1024 * 1024; // 300MB
  const ALLOWED_EXTENSIONS = ['stl','obj','3ds','ply','zip','rar','dcm','jpg','jpeg','png','pdf'];

  // ─── State ────────────────────────────────────────────────
  let selectedFiles = [];
  let isSubmitting = false;

  // ─── DOM Elements ──────────────────────────────────────────
  const form             = document.getElementById('order-form');
  const dropZone         = document.getElementById('drop-zone');
  const fileInput        = document.getElementById('file-input');
  const fileList         = document.getElementById('file-list');
  const uploadProgress   = document.getElementById('upload-progress');
  const progressBar      = document.getElementById('progress-bar');
  const uploadPercent    = document.getElementById('upload-percent');
  const uploadStatus     = document.getElementById('upload-status');
  const submitBtn        = document.getElementById('submit-btn');
  const submitIcon       = document.getElementById('submit-icon');
  const submitText       = document.getElementById('submit-text');
  const errorBanner      = document.getElementById('error-banner');
  const notesField       = document.getElementById('notes');
  const notesCount       = document.getElementById('notes-count');

  // ─── Init ─────────────────────────────────────────────────
  function init() {
    setupDropZone();
    setupFileInput();
    setupNotesCounter();
    setupFormSubmit();
    updateStepIndicators(1);
  }

  // ─── Step Indicator ────────────────────────────────────────
  function updateStepIndicators(step) {
    const indicators = [
      { id: 'step1-indicator', active: step >= 1 },
      { id: 'step2-indicator', active: step >= 2 },
      { id: 'step3-indicator', active: step >= 3 }
    ];
    
    indicators.forEach(({ id, active }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const [num, label] = el.children;
      if (active) {
        el.classList.remove('text-gray-400');
        el.classList.add('text-navy');
        if (num) { num.classList.remove('bg-gray-200','text-gray-400'); num.classList.add('bg-gold','text-navy-dark'); }
      } else {
        el.classList.add('text-gray-400');
        el.classList.remove('text-navy');
        if (num) { num.classList.add('bg-gray-200','text-gray-400'); num.classList.remove('bg-gold','text-navy-dark'); }
      }
    });
  }

  // ─── Drop Zone ─────────────────────────────────────────────
  function setupDropZone() {
    if (!dropZone) return;

    // Click to open file dialog
    dropZone.addEventListener('click', () => {
      if (!isSubmitting) fileInput.click();
    });

    // Prevent default drag behaviors
    ['dragenter','dragover','dragleave','drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
      });
      document.body.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
      });
    });

    // Highlight on drag over
    ['dragenter','dragover'].forEach(eventName => {
      dropZone.addEventListener(eventName, () => dropZone.classList.add('drag-over'));
    });

    ['dragleave','drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, () => dropZone.classList.remove('drag-over'));
    });

    // Handle drop
    dropZone.addEventListener('drop', e => {
      const files = Array.from(e.dataTransfer.files);
      handleFiles(files);
    });
  }

  // ─── File Input ────────────────────────────────────────────
  function setupFileInput() {
    if (!fileInput) return;
    fileInput.addEventListener('change', e => {
      const files = Array.from(e.target.files);
      handleFiles(files);
      // Reset input so same file can be selected again
      fileInput.value = '';
    });
  }

  // ─── File Handling ─────────────────────────────────────────
  function handleFiles(newFiles) {
    const validFiles = newFiles.filter(file => {
      const ext = getFileExtension(file.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        showError(`ไม่รองรับไฟล์ "${file.name}" — รูปแบบที่รองรับ: ${ALLOWED_EXTENSIONS.join(', ')}`);
        return false;
      }
      if (file.size > MAX_FILE_SIZE) {
        showError(`ไฟล์ "${file.name}" ใหญ่เกิน 300MB`);
        return false;
      }
      return true;
    });

    // Check total file count
    const available = MAX_FILES - selectedFiles.length;
    if (validFiles.length > available) {
      showError(`สูงสุด ${MAX_FILES} ไฟล์เท่านั้น (เหลือที่นำเข้าได้อีก ${available} ไฟล์)`);
      validFiles.splice(available);
    }

    if (validFiles.length === 0) return;

    selectedFiles = [...selectedFiles, ...validFiles];
    renderFileList();
  }

  function renderFileList() {
    if (!fileList) return;

    if (selectedFiles.length === 0) {
      fileList.innerHTML = '';
      return;
    }

    fileList.innerHTML = selectedFiles.map((file, index) => {
      const ext = getFileExtension(file.name).toLowerCase();
      const size = formatFileSize(file.size);
      const icon = getFileIcon(ext);
      return `
        <div class="file-item flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg p-3" data-index="${index}">
          <div class="file-icon ${ext}">${icon}</div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-navy truncate">${escapeHtml(file.name)}</p>
            <p class="text-xs text-gray-400 font-inter">${size}</p>
          </div>
          <button type="button" onclick="window.removeFile(${index})"
            class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-100 text-red-500 transition flex-shrink-0"
            title="ลบไฟล์ / Remove file">
            ✕
          </button>
        </div>
      `;
    }).join('');
  }

  // Global function for inline onclick
  window.removeFile = function(index) {
    selectedFiles.splice(index, 1);
    renderFileList();
  };

  // ─── Notes Counter ─────────────────────────────────────────
  function setupNotesCounter() {
    if (!notesField || !notesCount) return;
    notesField.addEventListener('input', () => {
      notesCount.textContent = notesField.value.length;
    });
  }

  // ─── Form Validation ───────────────────────────────────────
  function validateForm() {
    const errors = [];
    
    const clinicName = document.getElementById('clinicName')?.value.trim();
    const patientName = document.getElementById('patientName')?.value.trim();
    const dentistName = document.getElementById('dentistName')?.value.trim();
    const orderType = document.getElementById('orderType')?.value;
    const email = document.getElementById('email')?.value.trim();
    const phone = document.getElementById('phone')?.value.trim();

    if (!clinicName || clinicName.length < 2) errors.push('กรุณากรอกชื่อคลินิก (อย่างน้อย 2 ตัวอักษร)');
    if (!patientName || patientName.length < 2) errors.push('กรุณากรอกชื่อผู้ป่วย (อย่างน้อย 2 ตัวอักษร)');
    if (!dentistName || dentistName.length < 2) errors.push('กรุณากรอกชื่อทันตแพทย์ (อย่างน้อย 2 ตัวอักษร)');
    if (!orderType) errors.push('กรุณาเลือกประเภทงาน');

    if (email && !isValidEmail(email)) errors.push('รูปแบบอีเมลไม่ถูกต้อง');
    if (phone && !isValidThaiPhone(phone)) errors.push('รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง (ควรเป็น 0x-xxx-xxxx)');

    return errors;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function isValidThaiPhone(phone) {
    return /^0\d-\d{3}-\d{4}$/.test(phone.replace(/\s/g, ''));
  }

  // ─── Form Submit ────────────────────────────────────────────
  function setupFormSubmit() {
    if (!form) return;
    form.addEventListener('submit', handleSubmit);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    hideError();

    // Validate
    const errors = validateForm();
    if (errors.length > 0) {
      showError(errors.join(' • '));
      return;
    }

    setSubmitting(true);

    try {
      await submitOrder();
    } catch (err) {
      showError(err.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      setSubmitting(false);
    }
  }

  async function submitOrder() {
    updateStepIndicators(2);

    const formData = new FormData(form);
    
    // Add files
    selectedFiles.forEach(file => {
      formData.append('files', file);
    });

    // Show progress
    showUploadProgress();

    try {
      const response = await fetchWithProgress(`${API_BASE}/orders`, {
        method: 'POST',
        body: formData
      });

      if (!response.success) {
        throw new Error(response.error || 'เกิดข้อผิดพลาดในการส่งคำสั่งซื้อ');
      }

      updateStepIndicators(3);

      // Redirect to success page
      const params = new URLSearchParams({
        order_id: response.orderId || '',
        email: response.email || '',
        drive_link: response.driveLink || ''
      });

      window.location.href = `success.html?${params.toString()}`;

    } catch (err) {
      hideUploadProgress();
      throw err;
    }
  }

  // ─── Upload Progress ────────────────────────────────────────
  function showUploadProgress() {
    if (!uploadProgress) return;
    uploadProgress.classList.remove('hidden');
    progressBar.style.width = '0%';
    uploadPercent.textContent = '0%';
    uploadStatus.textContent = 'กำลังเริ่มต้นการอัปโหลด...';
  }

  function hideUploadProgress() {
    if (!uploadProgress) return;
    uploadProgress.classList.add('hidden');
  }

  function updateUploadProgress(percent, text) {
    if (!progressBar || !uploadPercent || !uploadStatus) return;
    progressBar.style.width = `${percent}%`;
    uploadPercent.textContent = `${percent}%`;
    if (text) uploadStatus.textContent = text;
  }

  // ─── Fetch with Progress ────────────────────────────────────
  function fetchWithProgress(url, options = {}) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      
      xhr.upload.addEventListener('progress', e => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          updateUploadProgress(percent, `กำลังอัปโหลด: ${formatFileSize(e.loaded)} / ${formatFileSize(e.total)}`);
        }
      });

      xhr.addEventListener('load', () => {
        try {
          const data = JSON.parse(xhr.responseText);
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
            reject(new Error(data.error || data.details?.join(' • ') || 'Upload failed'));
          }
        } catch {
          reject(new Error('Invalid response from server'));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง'));
      });

      xhr.addEventListener('abort', () => {
        reject(new Error('อัปโหลดถูกยกเลิก'));
      });

      xhr.open(options.method || 'GET', url);
      
      // Set headers
      if (options.headers) {
        Object.entries(options.headers).forEach(([key, value]) => {
          xhr.setRequestHeader(key, value);
        });
      }

      xhr.send(options.body);

      // Timeout
      setTimeout(() => {
        if (xhr.readyState < 4) {
          xhr.abort();
          reject(new Error('หมดเวลาการอัปโหลด (timeout) — ไฟล์ใหญ่เกินไป'));
        }
      }, 10 * 60 * 1000); // 10 min timeout
    });
  }

  // ─── Submitting State ────────────────────────────────────────
  function setSubmitting(value) {
    isSubmitting = value;
    if (submitBtn) {
      submitBtn.disabled = value;
      submitIcon.textContent = value ? '⏳' : '📤';
      submitText.textContent = value ? 'กำลังส่งคำสั่งซื้อ...' : 'ส่งคำสั่งซื้อ / Submit Order';
    }
  }

  // ─── Error Banner ───────────────────────────────────────────
  function showError(message) {
    if (!errorBanner) return;
    errorBanner.textContent = message;
    errorBanner.classList.remove('hidden');
    errorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideError() {
    if (!errorBanner) return;
    errorBanner.classList.add('hidden');
  }

  // ─── Utilities ──────────────────────────────────────────────
  function getFileExtension(filename) {
    return filename.split('.').pop().toLowerCase();
  }

  function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function getFileIcon(ext) {
    const icons = {
      'stl': '📐', 'obj': '📐', '3ds': '📐', 'ply': '📐',
      'dcm': '🏥',
      'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️',
      'pdf': '📄',
      'zip': '🗜️', 'rar': '🗜️'
    };
    return icons[ext] || '📎';
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ─── Boot ───────────────────────────────────────────────────
  init();
})();
