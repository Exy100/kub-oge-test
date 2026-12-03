const units=[
  {name:'Килобайт', school:'Кбайт', decimal:'кБ', binary:'кибибайт (КиБ, KiB)'},
  {name:'Мегабайт', school:'Мбайт', decimal:'МБ', binary:'мебибайт (МиБ, MiB)'},
  {name:'Гигабайт', school:'Гбайт', decimal:'ГБ', binary:'гибибайт (ГиБ, GiB)'},
  {name:'Терабайт', school:'Тбайт', decimal:'ТБ', binary:'тебибайт (ТиБ, TiB)'},
];

export function memoryReference(extended=false){
  const table=`<table><caption>Школьные обозначения в задачах кузницы</caption>
    <thead><tr><th scope="col">Единица</th><th scope="col">Объём</th>${extended?'<th scope="col">В байтах</th>':''}</tr></thead><tbody>
    <tr><th scope="row">Байт (Б, B)</th><td>8 бит</td>${extended?'<td>1</td>':''}</tr>
    ${units.map(({name,school},i)=>`<tr><th scope="row">${name} (${school})</th><td>1 024 ${i?units[i-1].school:'Б'}</td>${extended?`<td>2<sup>${10*(i+1)}</sup></td>`:''}</tr>`).join('')}
    </tbody></table>`;
  return `<div class="memory-reference"><p>Бит хранит одно значение: 0 или 1. В байте восемь таких ячеек.</p>
    <div class="ref-byte" aria-label="Пример одного байта: 01011010">${[...'01011010'].map(n=>'<b aria-hidden="true">'+n+'</b>').join('')}</div>
    <p>В задачах кузницы <strong>1 Кбайт = 1 024 байта</strong>.</p>
    ${table}
    <p>К меньшим единицам — умножай, к большим — дели. Например, 2 Гбайт = 2 × 1 024 = 2 048 Мбайт.</p>
    ${extended?`<h4>Как память хранит данные</h4>
    <p>Восемь нулей тоже занимают байт. Чтобы записать 11 бит в память с целыми байтами, понадобятся два байта: в первом заняты все восемь мест, во втором — три.</p>
    <p>В ОЗУ контроллер держит рабочие данные, пока включено питание. В ПЗУ хранится прошивка, которая нужна при следующем запуске.</p>
    <h4>Международные обозначения</h4><table><caption>Десятичная система, шаг 1 000</caption>
    <thead><tr><th scope="col">Название</th><th scope="col">Объём</th></tr></thead>
    <tbody>${units.map(({name,decimal},i)=>`<tr><th scope="row">${name} (${decimal})</th><td>1 000 ${i?units[i-1].decimal:'Б'}</td></tr>`).join('')}</tbody></table>
    <p>Для двоичного шага 1 024 в международном стандарте есть отдельные названия: ${units.map(unit=>unit.binary).join(', ')}. Школьный Кбайт в этих задачах равен 1 KiB, а десятичный кБ равен 1 000 байт. В других задачах сверяйся с условием.</p>
    <h4>Пример расчёта</h4><p>В журнале 12 записей по 4 байта. Вместе это 12 × 4 = 48 Б, или 48 × 8 = 384 бита. Обратная проверка: 384 ÷ 8 = 48 Б.</p>
    <p>Для изображения без сжатия умножь ширину на высоту и на число битов в одном пикселе. Результат получится в битах.</p>`:''}</div>`;
}
