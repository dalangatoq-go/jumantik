/* Contextual mascot assets. Presentation-only helper; transparent WebP poses. */
(function(w){'use strict';
 const files={welcome:'assets/maskot/poses/welcome.webp',checklist:'assets/maskot/poses/checklist.webp',magnifier:'assets/maskot/poses/magnifier.webp',thinking:'assets/maskot/poses/thinking.webp',thumbs:'assets/maskot/poses/thumbs.webp',education:'assets/maskot/poses/education.webp',anxious:'assets/maskot/poses/anxious.webp',stop:'assets/maskot/poses/stop.webp',larvae:'assets/maskot/poses/larvae.webp',working:'assets/maskot/poses/working.webp',clean:'assets/maskot/poses/clean.webp'};
 w.JWMaskot={src:function(key){return files[key]||files.welcome},img:function(key,alt,cls){const src=files[key]||files.welcome;return '<img class="jw-mascot '+(cls||'')+'" src="'+src+'" alt="'+String(alt||'Maskot Jumantik').replace(/[&<>\"\']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"\'":'&#39;'}[c]))+'" loading="lazy" decoding="async">'}};
})(window);
