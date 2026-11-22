window.Creative Hub = window.Creative Hub || {};
Creative Hub.escapeHTML = function(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
};
Creative Hub.getQueryParam = function(name) {
  return new URLSearchParams(window.location.search).get(name);
};
