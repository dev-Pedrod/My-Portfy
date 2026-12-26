import { Post } from './post';

export type Category = {
  id: number;
  name: string;
  posts: Array<Post>;
};
