import type { NavigatorScreenParams } from '@react-navigation/native';
import type { Overrides } from '@musskuba/core';

export type Tabs = { Kitchen: undefined; Recipes: undefined; Saved: undefined; Preferences: undefined };
export type Stack = {
  Home: NavigatorScreenParams<Tabs>;
  Recipe: { id: string };
  Add: { id?: string } | undefined;
  Ingredient: { id?: string; name?: string } | undefined;
  Chat: { recipeId?: string; step?: number; servings?: number } | undefined;
  Cook: { id: string; servings: number; overrides: Overrides };
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation { interface RootParamList extends Stack {} }
}
