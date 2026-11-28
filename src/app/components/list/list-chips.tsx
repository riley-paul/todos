import useIsLinkActive from "@/app/hooks/use-is-link-active";
import {
  Badge,
  IconButton,
  Kbd,
  Tooltip,
  type BadgeProps,
} from "@radix-ui/themes";
import { Link, linkOptions, useParams } from "@tanstack/react-router";
import { ListPlusIcon } from "lucide-react";
import React from "react";
import ListReorder from "./list-reorder";
import { ACCENT_COLOR } from "@/lib/constants";
import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import {
  GetListsForChipsDocument,
  type ShallowListFragment,
} from "@/app/gql.gen";
import useCreateList from "@/app/hooks/actions/use-create-list";
import { useSuspenseQuery } from "@apollo/client/react";

const ListChip: React.FC<{ list: ShallowListFragment }> = ({ list }) => {
  const link = linkOptions({
    to: "/todos/$listId",
    params: { listId: list.id },
  });

  const isActive = useIsLinkActive(link);

  const getColor = (): BadgeProps["color"] => {
    if (list.isPending) return "gray";
    return ACCENT_COLOR;
  };

  const getVariant = (): BadgeProps["variant"] => {
    if (isActive) return "solid";
    return "soft";
  };

  return (
    <Badge color={getColor()} variant={getVariant()} size="3" asChild>
      <Link {...link}>
        <span>{list.name}</span>
        {!list.isPending && (
          <span className="font-mono opacity-70">{list.todoCount}</span>
        )}
      </Link>
    </Badge>
  );
};

const ListChips: React.FC = () => {
  const currentListId = useParams({ strict: false, select: (s) => s.listId });
  const formatForDisplay = useFormatForDisplay();
  const handleCreateList = useCreateList();
  const { data: { lists = [] } = {} } = useSuspenseQuery(
    GetListsForChipsDocument,
  );

  useHotkey("A", handleCreateList, { ignoreInputs: true });

  if (lists.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {lists
        .filter(({ show, id }) => show || id === currentListId)
        .map((list) => (
          <ListChip key={list.id} list={list} />
        ))}
      <ListReorder lists={lists} />
      <Tooltip
        side="bottom"
        content={
          <span className="flex items-center gap-1">
            Add list
            <Kbd>{formatForDisplay("A")}</Kbd>
          </span>
        }
      >
        <IconButton
          size="1"
          className="size-7"
          variant="soft"
          onClick={handleCreateList}
        >
          <ListPlusIcon className="size-4" />
          <span className="sr-only">Create new list</span>
        </IconButton>
      </Tooltip>
    </div>
  );
};

export default ListChips;
