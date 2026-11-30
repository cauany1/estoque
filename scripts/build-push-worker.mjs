import { rolldown } from "rolldown";
const bundle=await rolldown({input:"scripts/firebase-messaging-worker.js",platform:"browser"});
await bundle.write({file:"public/firebase-messaging-sw.js",format:"iife",minify:true});
await bundle.close();
