import { GetListDocument } from "@/app/gql.gen";
import { useQuery } from "@apollo/client/react";

export default function useNumCompletedTodos(listId: string) {
  const { data: { list } = {} } = useQuery(GetListDocument, {
    variables: { listId },
  });
  const todos = list?.todos || [];
  return todos.filter((i) => i.isCompleted).length;
}
