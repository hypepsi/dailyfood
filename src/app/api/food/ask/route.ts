import { transcribeAudio } from "@/lib/ai/client";
import { ASK_TRANSCRIBE_HINT } from "@/lib/ai/prompts";
import { AppError, badRequest } from "@/lib/errors";
import { api } from "@/lib/http";
import { prepareFoodImage } from "@/lib/images";
import { askFood } from "@/services/food-ai";

export const maxDuration = 120;

const isFile = (value: unknown): value is File => value instanceof File && value.size > 0;
const MAX_TEXT = 200;
/** 去掉标点和空格再比较 */
const plain = (t: string) => t.replace(/[\s\p{P}]/gu, "");

/**
 * 吃之前问一下：打字、语音、照片三种问法共用一个入口，可以同时带。
 * 语音先转成文字；照片只发给 AI，不保存。估出热量和胀气值，不记录。
 */
export const POST = api({}, async ({ req, user }) => {
  const form = await req.formData().catch(() => {
    throw badRequest("请求格式不正确");
  });
  const audio = form.get("audio");
  const photo = form.get("image");
  let text = String(form.get("text") ?? "").trim().slice(0, MAX_TEXT);
  if (isFile(audio)) {
    text = (await transcribeAudio(user, { data: Buffer.from(await audio.arrayBuffer()), mimeType: audio.type }, ASK_TRANSCRIBE_HINT)).slice(0, MAX_TEXT);
    // 没录到人声时，识别模型有时会把提示里的例句原样吐回来；这种情况也算没听清
    if (text.length < 2 || plain(ASK_TRANSCRIBE_HINT).includes(plain(text))) throw new AppError(422, "no_speech", "没有听清，请靠近手机再说一次");
  }
  if (!text && !isFile(photo)) throw badRequest("说一下、写一下想吃什么，或者拍一张照片");
  const image = isFile(photo) ? await prepareFoodImage(Buffer.from(await photo.arrayBuffer())) : undefined;
  try {
    const result = await askFood(user, { text: text || undefined, image });
    return isFile(audio) ? { ...result, heard: text } : result;
  } catch (err) {
    // 让用户看到刚才听到了什么，方便判断是没听清还是说的不是吃的
    if (err instanceof AppError && err.code === "bad_request" && isFile(audio)) {
      throw badRequest(`听到的是「${text.slice(0, 60)}」，没看出来是什么吃的，请再说一次`);
    }
    throw err;
  }
});
