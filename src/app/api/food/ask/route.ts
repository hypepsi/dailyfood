import { api } from "@/lib/http";
import { askFood, foodAskInput } from "@/services/food-ai";

export const maxDuration = 90;

/** 吃之前问一下：估这份东西的热量和胀气值，不记录 */
export const POST = api({ body: foodAskInput }, ({ user, body }) => askFood(user, body.text));
