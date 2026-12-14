import { singleCovers } from './atlas-singles.js';
import { nCollabCovers } from './atlas-collabs-n.js';
import { sCollabCovers } from './atlas-collabs-s.js';

// https://yorushika.com/discography/detail/5/ lists the same release in both sections.
const silence = 'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/6952a498fc960e2df872f5b40662e85b.jpeg';

/** 已核对的发行官方图片；仅运行时获取，不把远端素材混入个人收藏或源码包。 */
export const verifiedReleaseCovers:Readonly<Record<string,string>>={
 ...singleCovers, ...nCollabCovers, ...sCollabCovers,
 'nbuna-Silence feat. Sarah Furukawa': silence,
 'collab-n-Silence feat. Sarah Furukawa': silence,
 // Release ID and jacket from https://yorushika.com/discography/detail/{id}/
 '2':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/e92d3f7feab94300fddae604738c9e02.jpeg',
 '6':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/f75d17e2ec5cebfb81fd579348cc7a11.jpeg',
 '7':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/9088008c68f0cc13f0024397770a066a.jpeg',
 '8':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1f2525fb9bbf8f42904fe4af3a09e87a.jpeg',
 '9':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/117c65b2b4dab0cf36b9024532972819.jpeg',
 '10':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/3bc3f5ba81768e40905e3237f56bf103.jpeg',
 '11':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b91080c8ef26ae51385fe1d4b5b1e968.jpeg',
 '15':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/d46f335b9c9bcc9eadbfd1444e58e113.png',
 '18':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/1b2e9db3844bbda3f9bb1b38a93ed79a.jpeg',
 '30':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/000049e271bc349f0a25bd427a43f0c7.jpeg',
 '70':'https://s3-aop.plusmember.jp/prod/public/yorushika/contents/discography/b0f4bb69f886926b8ad8f16ead07f38c.jpeg',
 // https://www.creephyp.com/discography/detail/1020/：7寸盘含n-buna Remix。
 'collab-n-kiken-remix':'https://www.creephyp.com/static/creephyp/contents/discography/21d740116b7c3319906bf7a85db5b8ab.jpeg',
 // LD&K 2021-06-02「真夏のダイナソー」アートワーク公開。
 'collab-n-dinosaur':'https://ldandk.com/wp-content/uploads/2021/06/f407eae3de88da1ddc40c28dd2231dcc.jpg',
};
