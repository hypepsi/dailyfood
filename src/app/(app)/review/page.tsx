import { redirect } from "next/navigation";

/** 「AI 分析」页已经并进「食谱」页，旧链接直接跳过去 */
export default function ReviewPage() {
  redirect("/recipes#bloat");
}
