// Only the public brief, never the project or its files, crosses the connector.
export function requestFor(form,history=[],option=null){
 const {company,goal,topic,style,width,depth,height,guests}=form
 const preferences=[['质感要求',form.texture],['配色要求',form.colors],['避开元素',form.avoid],['质量要求',form.quality]].filter(([,v])=>v?.trim()).map(([k,v])=>k+'：'+v.trim())
 if(option&&!['sample','full'].includes(form.level))throw Error('请先选择出稿层次')
 const need=[
  '企业业务：'+company.trim(),'目的和受众：'+goal.trim(),topic.trim()?'意向主题：'+topic.trim():'主题待建议',
  ...preferences,
  ...history.map(t=>'上次追问：'+t.question+'\n客户补充：'+t.answer),
  option&&('采用方向：'+option.title+'。'+option.idea+'\n活动流程：'+option.flow+
   '\n围绕这场活动设计。将实际流程写入时间安排，物料逐一列入点位，不能套用固定展览。不要捏造报价。'),
  option&&(form.level==='sample'?'本轮仅做风格小样：只出一件主视觉，不扩展整套物料。用原创图形体现已确认的质感、配色和质量要求，concept 明示这是单件小样。':'本轮做整套初稿：按已确认的质感、配色和质量要求细化全部必要物料，各画面有系列感。'),
  option&&form.confirmation?.trim()&&('生成前补充：'+form.confirmation.trim())
 ].filter(Boolean).join('\n')
 if(need.length>10000)throw Error('内容较长，请精简需求')
 return {topic:option?.title||topic.trim()||'活动策划',need,
  style:option?[option.style,option.colors.join(' '),style.trim()].join(' '):style.trim(),
  width:width/1000,depth:depth/1000,height:height/1000,guests,consent:true}
}

// A brief may mention several colours, including colours to avoid. Only infer
// a paper background from an affirmative instruction about the background.
export const keyVisual=project=>project.items.find(i=>i.print&&i.kind==='main')||project.items.find(i=>i.print)
export function backgroundFor(colors,choice){
 if(['0','1','2'].includes(choice))return Number(choice)
 const parts=String(colors||'').split(/[，,、。；;！!\n]/u).map(v=>v.trim()).filter(Boolean)
 if(parts.some(v=>/(?:不|避免|避开|禁用|除外|拒绝|别用|勿用|去掉|禁止|无须|换掉|取消|改成|改为)/.test(v)&&/(?:米白|奶白|纸白|奶油白|纸色|底|背景)/.test(v)))return null
 const paper=/^(?:(?:主视觉|主画面|主图|小样)(?:用|要|为)?|使用|采用|用|选择|以|要|希望用)?(?:米白色?|奶油白色?|奶白色?|纸白色?|纸色)(?:的|为|做|作|作为)?(?:纸底|底|底色|背景)(?:色)?$/u
 return parts.some(v=>paper.test(v))?1:null
}
export function mainBackground(project,ink){
 const item=keyVisual(project)
 if(!item||![0,1,2].includes(ink)||item.ink===ink)return project
 return {...project,items:project.items.map(i=>i===item?{...i,ink}:i)}
}
