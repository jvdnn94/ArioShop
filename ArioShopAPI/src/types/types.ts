export type CategoryTreeNode = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  children: CategoryTreeNode[];
};