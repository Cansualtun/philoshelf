import React, {useEffect, useState} from 'react';
import './new-year.css';

const ornaments = [
  ['Ocak', 50, 22, 'Yeni yılda ilk kez neyi denemek istersin?'],
  ['Şubat', 42, 35, 'Kime daha sık “İyi ki varsın” demek istiyorsun?'],
  ['Mart', 58, 36, 'Hangi fikrini yeniden gözden geçirmeye hazırsın?'],
  ['Nisan', 33, 49, 'Çocukken merak ettiğin hangi sorunun peşine düşerdin?'],
  ['Mayıs', 50, 51, 'Hangi kitabı bir arkadaşınla birlikte okumak isterdin?'],
  ['Haziran', 67, 48, 'Kendine bir gün ayırsan onu nasıl geçirirdin?'],
  ['Temmuz', 26, 64, 'Yavaşladığında neleri fark ediyorsun?'],
  ['Ağustos', 42, 66, 'Hangi küçük alışkanlık gününü güzelleştiriyor?'],
  ['Eylül', 58, 65, 'Kimden ne öğrenmek isterdin?'],
  ['Ekim', 74, 63, 'Neye hayır demek sana zaman kazandırırdı?'],
  ['Kasım', 35, 79, 'Bu yıl hangi anı bir mektupta saklamak isterdin?'],
  ['Aralık', 65, 79, 'Bir yıl sonraki kendine hangi soruyu sormak istersin?'],
];

export function NewYearPage() {
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    const previous = document.title;
    document.title = 'Yılbaşı ağacı · Philoshelf';
    return () => { document.title = previous; };
  }, []);

  return <main className="winter">
    <a href="/">← Philoshelf</a>
    <h1>Yılbaşı ağacı</h1>
    <p>12 ay, 12 soru. Bir süs seç ve sorunu keşfet.</p>
    <div className="fir" role="group" aria-label="Aylar">
      <svg viewBox="0 0 360 420" aria-hidden="true">
        <ellipse cx="180" cy="400" rx="115" ry="8" fill="#112f29"/>
        <path fill="#bd8556" d="M163 354h34v46h-34z"/>
        {['#316d56','#397b60','#43886a','#509374'].map((fill,i) =>
          <g key={fill} transform={`translate(180 ${346-i*72}) scale(${1-i*.185} ${1-i*.115})`}>
            <path fill={fill} stroke="#214d40" strokeWidth="3"
              d="M0 -150 Q65 -52 161 10 Q128 28 91 18 Q48 45 0 29 Q-48 45 -91 18 Q-128 28 -161 10 Q-65 -52 0 -150"/>
            <path d="M-132 -9 Q0 40 132 -9" fill="none" stroke="#ffdb8e" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 16"/>
          </g>)}
        <path className="fir-star" fill="#ffdc90" d="M180 3l8 19 21 2-16 14 5 21-18-11-18 11 5-21-16-14 21-2z"/>
      </svg>
      {ornaments.map(([month,x,y],i) =>
        <button key={month} style={{left:x+'%',top:y+'%'}} aria-label={month}
          aria-pressed={selected === i} onClick={() => setSelected(i)}>{i+1}</button>)}
    </div>
    <section aria-live="polite" aria-atomic="true">
      {selected !== null && <><strong>{ornaments[selected][0]}</strong>
        <p>{ornaments[selected][3]}</p></>}
    </section>
  </main>;
}
