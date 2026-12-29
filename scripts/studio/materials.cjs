// Optional local texture charts from the original Standing Tall production.
// The chapter video and the self-contained copy use the same materials.
const fs = require('node:fs');
const charts = [
  'exec-3ca978b7-d426-4591-81d9-401580f69bf7.png',
  'exec-a447b75b-ec8f-4f3f-877b-659621054aba.png',
  'exec-aa03c860-b5a4-4adc-ba9f-03f7caa113b5.png',
].map(name => 'generated_images/' + name);

module.exports = function studioMaterials() {
  if (!charts.every(file => fs.existsSync(file))) return '';
  const pictures = charts.map(file =>
    `<img alt="" src="data:image/png;base64,${fs.readFileSync(file).toString('base64')}">`);
  return '<template id="studio-materials">' + pictures.join('') + '</template>';
};
