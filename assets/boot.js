// loads the dashboard bundle with a fresh URL every time, so a cached copy never wins
var v = Date.now();
var s = document.createElement('script');
s.type = 'module';
s.src = './assets/app.js?v=' + v;
document.body.appendChild(s);
