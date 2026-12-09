export const TOPICS = [
  "Everyday life",
  "Little joys",
  "Outside",
  "At home",
  "In between",
] as const;
export const PROMPTS = [
  {
    title: "Something small. Something good.",
    description:
      "The coffee, the light, the tiny win. What made you pause today?",
  },
  {
    title: "The view from right here.",
    description:
      "No perfect destination needed. Show us where life finds you today.",
  },
  {
    title: "A little beautifully ordinary.",
    description:
      "Your desk. Your walk home. The things that quietly make up your day.",
  },
  {
    title: "Your kind of recharge.",
    description: "What does taking a breath look like for you today?",
  },
  {
    title: "A moment worth keeping.",
    description:
      "It doesn’t have to be a big one. Just something that feels like you.",
  },
  {
    title: "Life, between the plans.",
    description: "An unplanned pause, a detour, a little bit of real life.",
  },
  {
    title: "Hello from your corner.",
    description: "Show us a small piece of your world, exactly as it is.",
  },
];
export const dailyPrompt = () =>
  PROMPTS[Math.floor(Date.now() / 86400000) % PROMPTS.length];
export type Profile = {
  id: string;
  handle: string;
  name: string;
  bio: string;
  color: string;
  created_at: number;
  following?: number;
  post_count?: number;
  isFollowing?: number;
  suspended?: number;
};
export type Post = {
  id: string;
  user_id: string;
  caption: string;
  topic: string;
  prompt: string;
  width: number;
  height: number;
  created_at: number;
  handle: string;
  name: string;
  color: string;
  saved: number;
  comment_count: number;
  isFollowing: number;
  example?: boolean;
  photo?: string;
};
export type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: number;
  handle: string;
  name: string;
  color: string;
};
export type Notification = {
  id: string;
  type: string;
  post_id: string | null;
  body: string;
  created_at: number;
  seen: number;
  handle: string;
  name: string;
  color: string;
};
export const EXAMPLES: Post[] = [
  {
    id: "example-coffee",
    user_id: "example",
    name: "A slower morning",
    handle: "example",
    color: "coral",
    caption:
      "Coffee before the world gets loud. A small thing, but a good thing.",
    topic: "Little joys",
    prompt: "",
    photo: "/examples/coffee.jpg",
    width: 1200,
    height: 1500,
    created_at: 0,
    saved: 0,
    comment_count: 0,
    isFollowing: 0,
    example: true,
  },
  {
    id: "example-walk",
    user_id: "example",
    name: "The long way home",
    handle: "example",
    color: "sage",
    caption: "Took the scenic route. Forgot what I was rushing for.",
    topic: "Outside",
    prompt: "",
    photo: "/examples/walk.jpg",
    width: 1200,
    height: 1500,
    created_at: 0,
    saved: 0,
    comment_count: 0,
    isFollowing: 0,
    example: true,
  },
  {
    id: "example-desk",
    user_id: "example",
    name: "A work in progress",
    handle: "example",
    color: "blue",
    caption:
      "An ordinary afternoon, a very full notebook, and a little room to think.",
    topic: "Everyday life",
    prompt: "",
    photo: "/examples/desk.jpg",
    width: 1200,
    height: 1500,
    created_at: 0,
    saved: 0,
    comment_count: 0,
    isFollowing: 0,
    example: true,
  },
];
