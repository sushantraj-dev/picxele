// loads the dashboard bundle with a fresh URL every time, so a cached copy never wins
(function () {
  var s = document.createElement('script');
  s.type = 'module';
  s.src = './assets/app.js?v=' + Date.now();
  (document.head || document.body || document.documentElement).appendChild(s);
})();
