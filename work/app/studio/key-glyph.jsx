import React from 'react'

// 工具小图按同一套 24 格坐标画。强调笔仅标记动作方向和基准位置。
const strokes={
 map:['M3 9V4h5m5 0h8v6m0 4v6H3v-6m7-10v9h4m-4 3v4','M3 11.5h4M5 9.5v4M15 10h6'],
 room:['m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10','m7.5 9.5 9-5M12 12l5-2.8'],
 export:['M4 12V4h6M2 14l4 4h12l4-4v7H2z','M10 13 20 3m-7 0h7v7'],
 select:['M4 4l16 7-7 2-2 7zM14 14l6 6','M14 3h7v4M3 14v7h4'],
 pan:['M8 11V5a1.6 1.6 0 0 1 3.2 0v5-6a1.6 1.6 0 0 1 3.2 0v6-4a1.6 1.6 0 0 1 3.2 0v5-2a1.6 1.6 0 0 1 3.2 0v5c0 4-2.5 7-6.5 7h-1c-3 0-5.2-1.9-6.5-4L3 11.6q.8-2.8 3.4-.8L8 12','M10.5 15h6m-2-2 2 2-2 2'],
 grid:['M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18','M9 9h6v6H9z'],
 add:['M4 10V4h6M4 15v5h5m6 0h5v-6M3 12h3M12 18v3','M10 10h11m-5.5-5.5v11'],
 fit:['M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M12 7a5 5 0 1 0 .01 10A5 5 0 0 0 12 7z','M12 4v6m0 4v6M4 12h6m4 0h6'],
 undo:['M3 9h12a6 6 0 1 1 0 12h-2M8 4 3 9l5 5','M9 21H6'],
 zoom:['M10 3a7 7 0 1 0 .01 14A7 7 0 0 0 10 3zM15 15l6 6','M6.8 10h6.4M10 6.8v6.4'],
 less:['M10 3a7 7 0 1 0 .01 14A7 7 0 0 0 10 3zM15 15l6 6','M6.8 10h6.4'],
 draw:['m5 14 11-11 5 5-11 11-7 2zM13 6l5 5M5 14l5 5','M14 21h7m-2-2v2'],
 ruler:['M3 3h18v6H9v12H3zM7 3v3m4-3v2m4-2v3m3-3v2M3 11h3m-3 4h2m-2 3h3','M13 17h8m-4-4v8'],
 brief:['M8 5H4v16h16V5h-4M9 3h6v4H9zM8 12h8m-8 4h5','M16 16h1'],
 swatch:['M4 3h6v15a3 3 0 0 1-6 0zM10 12l6-6 4 4-10 10M16 15h5v6H7','M4 9h6M4 13h6'],
 copy:['M9 8h11v13H9zM5 16H3V3h11v2','M12 14h5m-2.5-2.5v5'],
 bin:['M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3','M10 10v7m4-7v7'],
 orient:['M12 2 4 21l8-5 8 5z','M12 6v10'],
 proof:['M11 20H4V3h12l3 3v5M14 3v5h5M8 9h2M8 13h4','m12 17 3 3 6-7'],
 bill:['M3 4h18v16H3zM3 10h18M10 10v10M3 15h18','M7 7h3m5 0h2'],
 print:['M6 8V3h12v5M6 17H2V8h20v9h-4M7 14h10v7H7zM5 11h2','M10 17h4'],
 pack:['m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10','m7.5 5 9 4v5'],
 test:['M5 6h7M5 12h3M5 18h5M2 6h.1M2 12h.1M2 18h.1','M14 9l8 5-8 5z'],
 lens:['M8 5l2-2h4l2 2h5v14H3V5zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0','M12 10v4m-2-2h4']
}
export function Glyph({name,turn=0}){
 const [body,detail]=strokes[name==='redo'?'undo':name]
 return <svg className="fn-glyph" aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
 <g transform={name==='redo'?'translate(24 0) scale(-1 1)':'rotate('+turn+' 12 12)'}><path d={body}/><path className="etch" strokeWidth="2" d={detail}/></g>
 </svg>
}
