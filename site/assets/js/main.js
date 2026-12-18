// Contact form sends to the site's same-origin Worker endpoint.
document.getElementById('contactForm').addEventListener('submit', async function(e){
  e.preventDefault();
  var form = e.currentTarget;
  var button = document.getElementById('contactSubmit');
  var status = document.getElementById('formStatus');
  var originalLabel = button.textContent;
  status.textContent = '';
  button.disabled = true;
  button.textContent = 'Sending…';

  try {
    var response = await fetch('/api/contact', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        name: form.elements.name.value,
        email: form.elements.email.value,
        toy: form.elements.toy.value,
        message: form.elements.message.value,
        website: form.elements.website.value
      })
    });
    var result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || 'Please try again.');
    form.reset();
    status.textContent = 'Thanks! Your message is on its way. Demi will get back to you soon.';
  } catch (error) {
    status.textContent = error.message || 'We couldn’t send your message. Please try again or email Demi directly.';
  } finally {
    button.disabled = false;
    button.textContent = originalLabel;
  }
});

// services accordion
document.querySelectorAll('.service-head').forEach(function(btn){
  btn.addEventListener('click', function(){
    var wrap = btn.nextElementSibling;
    var open = wrap.classList.toggle('open');
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    wrap.setAttribute('aria-hidden', open ? 'false' : 'true');
  });
});

// gallery before/after toggle
document.querySelectorAll('.toggle-pill button').forEach(function(btn){
  btn.addEventListener('click', function(){
    var card = btn.closest('.toy-card');
    var show = btn.dataset.show;
    card.querySelectorAll('.toy-panel').forEach(function(p){
      var visible = p.classList.contains(show);
      p.classList.toggle('active', visible);
      p.setAttribute('aria-hidden', visible ? 'false' : 'true');
    });
    card.querySelectorAll('.toggle-pill button').forEach(function(b){
      var selected = b === btn;
      b.classList.toggle('active-btn', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  });
});

// gallery show more/less
var galleryBtn = document.getElementById('galleryToggle');
galleryBtn.addEventListener('click', function(){
  var extras = document.querySelectorAll('.extra-card');
  var showing = extras[0].classList.contains('show');
  extras.forEach(function(c){ c.classList.toggle('show'); });
  galleryBtn.textContent = showing ? 'See more restorations ✨' : 'Show fewer ↑';
});

// scroll reveal
var revealEls = document.querySelectorAll('.reveal');
if('IntersectionObserver' in window){
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('is-visible'); io.unobserve(e.target); } });
  }, {threshold:.15});
  revealEls.forEach(function(el){ io.observe(el); });
} else {
  revealEls.forEach(function(el){ el.classList.add('is-visible'); });
}

// floating action button visibility
var fab = document.getElementById('fab');
var heroEl = document.querySelector('.hero');
var contactEl = document.getElementById('contact');
var pastHero = false, atContact = false;
function updateFab(){ fab.classList.toggle('show', pastHero && !atContact); }
if('IntersectionObserver' in window){
  new IntersectionObserver(function(entries){ entries.forEach(function(e){ pastHero = !e.isIntersecting; updateFab(); }); }, {threshold:0}).observe(heroEl);
  new IntersectionObserver(function(entries){ entries.forEach(function(e){ atContact = e.isIntersecting; updateFab(); }); }, {threshold:.15}).observe(contactEl);
}
