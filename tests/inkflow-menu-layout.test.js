import test from 'node:test';
import assert from 'node:assert/strict';
import { fitInkflowMenu,inkflowMenuBounds } from '../dist/browser/desktop/playback/inkflow-menu-layout.js';

test('Media-stage More opens fully inside its left edge, not just the window edge',()=>{
  const clip=inkflowMenuBounds({left:225,top:89,right:1001,bottom:522},{width:1260,height:700});
  const result=fitInkflowMenu(clip,{left:249,top:468,right:302,bottom:496},{width:164,height:154});
  assert.deepEqual(result,{left:249,top:308,width:164,height:154,opensAbove:true});
  assert(result.left+result.width<=clip.right && result.top>=clip.top);
});
test('Near the upper edge open below; near a corner use stage-contained bounds',()=>{
  const clip=inkflowMenuBounds({left:-8,top:16,right:360,bottom:375},{width:285,height:340});
  const result=fitInkflowMenu(clip,{left:239,top:33,right:268,bottom:60},{width:144,height:154});
  assert(!result.opensAbove);assert.equal(result.top,66);
  assert(result.left>=clip.left&&result.left+result.width<=clip.right&&result.top+result.height<=clip.bottom);
});
test('Narrow, short and right-to-left scenes keep a scrollable menu within the true visible frame',()=>{
  const clip=inkflowMenuBounds({left:58,top:95,right:164,bottom:235},{width:240,height:260});
  const result=fitInkflowMenu(clip,{left:70,top:194,right:146,bottom:220},{width:200,height:154},true);
  assert.equal(result.left,65);assert.equal(result.width,92);
  assert.equal(result.top,102);assert.equal(result.height,86);
  assert(result.opensAbove);
});
