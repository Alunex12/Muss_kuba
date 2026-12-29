import type { NavigatorScreenParams } from '@react-navigation/native';

export type Tabs = { Kitchen: undefined; Recipes: undefined; Saved: undefined; Preferences: undefined };
export type Stack = {
  Home: NavigatorScreenParams<Tabs>;
  Recipe: { id: string };
  Add: { id?: string } | undefined;
  Ingredient: { id?: string; name?: string } | undefined;
  Chat: { recipeId?: string; step?: number; servings?: number } | undefined;
  /** Shows the dish saved as `cooking` in the store. */
  Cook: undefined;
  Shopping: undefined;
  Soon: { id?: string } | undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation { interface RootParamList extends Stack {} }
}
