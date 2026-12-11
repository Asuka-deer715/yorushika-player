// 独立小进程等待播放器真正退出后再启动安装器，避免托盘/一起听退房延迟造成文件占用。
const {spawn}=require('node:child_process');const path=require('node:path');
const [pid,file,directory]=process.argv.slice(2);if(!/^\d+$/.test(pid)||!path.isAbsolute(file)||!/^Yorushika-[0-9A-Za-z.-]+-setup\.exe$/.test(path.basename(file))||!path.isAbsolute(directory))process.exit(1);
let attempts=0;const timer=setInterval(()=>{let alive=true;try{process.kill(Number(pid),0);}catch{alive=false;}if(alive){if(++attempts>=600){clearInterval(timer);process.exit(1);}return;}clearInterval(timer);const child=spawn(file,['/DIR='+directory,'/NORESTART'],{detached:true,stdio:'ignore',shell:false});child.once('error',()=>process.exit(1));child.once('spawn',()=>{child.unref();process.exit(0);});},100);
