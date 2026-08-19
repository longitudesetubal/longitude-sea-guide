const fs = require('fs');
const path = require('path');

function codepoints(s){
  return Array.from(s).map(ch=>ch.codePointAt(0));
}

function show(name){
  console.log('---', name, '---');
  const cp = codepoints(name);
  console.log('String:', name);
  console.log('Codepoints:', cp.join(' '));
  console.log('NFC == original?', name === name.normalize('NFC'));
  console.log('NFD == original?', name === name.normalize('NFD'));
  console.log('NFC:', name.normalize('NFC'));
  console.log('NFD:', name.normalize('NFD'));
}

const imagesDir = path.join(__dirname, '..', 'images', 'arrabida');
console.log('Images dir:', imagesDir);
const files = fs.readdirSync(imagesDir);
console.log('Files in images/arrabida:');
files.forEach(f=>{
  show(f);
});

function checkJson(jsonPath){
  const full = path.join(__dirname, '..', jsonPath);
  console.log('\nChecking JSON:', jsonPath);
  const txt = fs.readFileSync(full,'utf8');
  const data = JSON.parse(txt);
  data.forEach(item=>{
    if(item.id === 'biblioteca' || item.id === 'comenda'){
      console.log('\nItem id:', item.id);
      console.log('image string:', item.image);
      show(item.image);
      const imgPath = path.join(__dirname, '..', item.image.replace(/\//g, path.sep));
      console.log('Resolved path:', imgPath);
      console.log('Exists?:', fs.existsSync(imgPath));
      if(fs.existsSync(imgPath)){
        const stat = fs.statSync(imgPath);
        console.log('Size:', stat.size, 'bytes');
      }
    }
  });
}

checkJson('data/arrabida.json');
checkJson('data/arrabida_en.json');

// Compare JSON image strings to actual filenames exact equality
console.log('\nComparing JSON image basenames to actual files:');
const actualSet = new Set(files);
['images/arrabida/biblioteca.jpg','images/arrabida/comenda.jpg'].forEach(img=>{
  const base = path.basename(img);
  console.log(base, 'in actualSet?', actualSet.has(base));
  // try normalization variants
  console.log('NFC in set?', actualSet.has(base.normalize('NFC')),'; NFD in set?', actualSet.has(base.normalize('NFD')));
});
