import { useState } from "react";
import ColorSearch from "@/components/home/PictureCards/ColorSearch";
import Posts from "@/components/home/PictureCards/Posts";
import Pane from "@/components/Pane";
import { useMediaQuery } from "@/hooks/use-media-query";

const TABS = ["posts", "colors"] as const;

/** Two panes next to each other. Phones show one of them at a time. */
export default function Pictures() {
  const phone = !useMediaQuery("(min-width:768px)");
  const [tab, setTab] = useState<(typeof TABS)[number]>("posts");
  const tabs = phone && (
    <div className="line">
      {TABS.map((name) => (
        <button
          key={name}
          className="action flex-1"
          aria-pressed={tab === name}
          onClick={() => setTab(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {(!phone || tab === "posts") && (
        <Pane title="posts" main>
          {tabs}
          <Posts />
        </Pane>
      )}
      {(!phone || tab === "colors") && (
        <Pane title="colors" main={phone}>
          {tabs}
          <ColorSearch />
        </Pane>
      )}
    </>
  );
}
