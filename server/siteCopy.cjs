const defaults=require('../content/catalogue.json')
const original=require('../content/original-copy.json')
// Upgrade untouched fields even if a previous CMS save included every default.
module.exports=function siteCopy(saved={}){
 const result={...defaults}
 for(const key of Object.keys(defaults)){
  if(typeof saved[key]==='string'&&saved[key]!==original[key])result[key]=saved[key]
 }
 return result
}
