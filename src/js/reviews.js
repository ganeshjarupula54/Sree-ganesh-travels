const REVIEWS = [
  {
    name: 'Srinivas Petta',
    letter: 'S',
    bg: '#1A73E8',
    avatar: '/assets/images/rev-srinivas.png',
    rating: 5,
    date: '3 months ago',
    text: 'Excellent service from start to finish! Ganesh was an outstanding driver—very respectful, punctual, and experienced. His driving was safe and smooth, and he made the entire journey stress-free and enjoyable.\n\nThank you, Ganesh, for the great service and wonderful hospitality. I would definitely choose this travel agency again and highly recommend it to everyone!'
  },
  {
    name: 'Katravath Jyothi',
    letter: 'K',
    bg: '#00897B',
    avatar: '/assets/images/rev-katravath.png',
    rating: 5,
    date: '4 months ago',
    text: 'Our trip was completely stress-free and wonderfully organized from start to finish. Everything from the hotel choices to the local transfers went seamlessly, and our planner was always available to answer questions. Highly recommend'
  },
  {
    name: 'Kamal Remalli',
    letter: 'K',
    bg: '#7E57C2',
    avatar: '/assets/images/rev-kamal.png',
    rating: 5,
    date: '8 months ago',
    text: 'I recently travelled in this car, and the experience was really comfortable and enjoyable. The seating was soft and spacious, making even a long journey feel relaxing.\nThe ride quality was smooth, with minimal bumps felt even on uneven roads. I especially liked how quiet the cabin was, which made the trip more peaceful.\nThere was good legroom and enough space to sit comfortably without feeling cramped. The air conditioning worked perfectly, keeping the temperature pleasant throughout the journey.\nOverall, it was a very comfortable and stress-free travel experience.'
  },
  {
    name: 'Masaiah 4322',
    letter: 'M',
    bg: '#5C6BC0',
    avatar: null,
    rating: 5,
    date: '5 months ago',
    text: 'Excellent transport service for wedding events... satisfied....thank you sree Ganesh travels'
  },
  {
    name: 'Nani Mudhiraj',
    letter: 'N',
    bg: '#00796B',
    avatar: null,
    rating: 5,
    date: 'a year ago',
    text: 'One of the best travel experiences I’ve had. The vehicle was clean, spacious, and air-conditioned. The driver was punctual, courteous, and drove safely throughout. Highly satisfied and will recommend to friends'
  },
  {
    name: 'Abigail Aramandla',
    letter: 'A',
    bg: '#C2185B',
    avatar: null,
    rating: 5,
    date: 'a year ago',
    text: 'Words honestly can’t even begin to describe how amazing our experience was with Sri Ganesh Travel Services. From start to finish, anna was patient, friendly, super efficient, and always right on time. This is our second time booking with him, and he continues to go above and beyond every single time. Highly, highly recommend his services — truly the best.'
  },
  {
    name: 'lokesh dammai',
    letter: 'l',
    bg: '#EF6C00',
    avatar: '/assets/images/rev-lokesh.png',
    rating: 5,
    date: '3 months ago',
    text: 'Experienced drivers, budget friendly, whenever I went Hyderabad I used only sri ganesh travels as my primary travel.those drivers are very responsible.'
  }
];

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export { REVIEWS };

export function renderReviewsSsrHtml() {
  return REVIEWS.map(r => {
    const paragraphs = esc(r.text).replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>');
    return `
      <article class="rev-card">
        <div>
          <div class="font-display font-bold text-sm sm:text-[15px] text-navy-900 leading-tight">${esc(r.name)}</div>
          <div class="text-[11px] text-muted mt-0.5">${esc(r.date)} &middot; ${r.rating}/5 on Google</div>
          <p class="rev-text text-xs sm:text-sm text-ink leading-relaxed mt-2">&ldquo;${paragraphs}&rdquo;</p>
        </div>
      </article>`;
  }).join('');
}

export function initReviews() {
  const section = document.getElementById('customer-reviews');
  const track = document.getElementById('rev-track');
  if (!track || !section) return;

  const starSvg = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.86L12 17.77l-6.18 3.23L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>';
  const gIcon = '<svg class="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/><path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/></svg>';
  const checkSvg = '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  const renderCard = (r, isDup) => {
    const isLong = r.text.length > 260;
    const paragraphs = esc(r.text).replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>');
    const avatarHtml = r.avatar
      ? `<img src="${r.avatar}" alt="${esc(r.name)} profile photo" width="40" height="40" loading="lazy" decoding="async" class="rev-avatar-img shrink-0" />`
      : `<div class="rev-avatar-fallback shrink-0" style="background:${r.bg};" aria-hidden="true">${esc(r.letter)}</div>`;
    return `
      <article class="rev-card"${isDup ? ' aria-hidden="true"' : ''}>
        <div>
          <div class="flex items-start justify-between gap-3 mb-3">
            <div class="flex items-center gap-2.5 min-w-0">
              ${avatarHtml}
              <div class="min-w-0">
                <h3 class="font-display font-bold text-sm sm:text-[15px] text-navy-900 leading-tight truncate">${esc(r.name)}</h3>
                <div class="text-[11px] text-muted mt-0.5">${esc(r.date)}</div>
              </div>
            </div>
            ${gIcon}
          </div>
          <div class="mb-2.5">
            <span class="rev-stars inline-flex items-center gap-0.5" role="img" aria-label="${r.rating} out of 5 stars">${starSvg.repeat(r.rating)}</span>
          </div>
          <p class="rev-text text-xs sm:text-sm text-ink leading-relaxed">“${paragraphs}”</p>
          ${isLong ? `<button type="button" data-rev-toggle="1" aria-expanded="false"${isDup ? ' tabindex="-1"' : ''} class="rev-toggle-btn mt-2 text-xs font-semibold transition-colors">Read full review</button>` : ''}
        </div>
        <div class="pt-3 mt-4 border-t border-slate-100 flex items-center justify-end text-[11px]">
          <span class="rev-verified inline-flex items-center gap-1">${checkSvg}<span>Verified on Google</span></span>
        </div>
      </article>
    `;
  };

  track.innerHTML = REVIEWS.map(r => renderCard(r, false)).join('') + REVIEWS.map(r => renderCard(r, true)).join('');

  track.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rev-toggle]');
    if (!btn) return;
    const card = btn.closest('.rev-card');
    const body = card ? card.querySelector('.rev-text') : null;
    if (!body) return;
    const expanded = body.classList.toggle('is-expanded');
    btn.setAttribute('aria-expanded', String(expanded));
    btn.textContent = expanded ? 'Show less' : 'Read full review';
    const anyOpen = Boolean(track.querySelector('.rev-text.is-expanded'));
    section.classList.toggle('is-paused', anyOpen);
  });
}
