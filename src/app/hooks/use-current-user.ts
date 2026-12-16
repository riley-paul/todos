import { useSuspenseQuery } from "@apollo/client/react";
import { GetMeDocument } from "../gql.gen";

export default function useCurrentUser() {
  const {
    data: { me },
  } = useSuspenseQuery(GetMeDocument);
  return me;
}
