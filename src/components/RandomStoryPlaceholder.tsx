// Holds the sheet's resting slot until random-story mode exists. Static on purpose.
export default function RandomStoryPlaceholder() {
  return (
    <div className="sheet__story sheet__random">
      <div className="sheet__top">
        <div className="sheet__ident">
          <p className="panel__byline">Coming soon</p>
          <h2 className="sheet__random-title">Random story</h2>
        </div>
        <button type="button" className="sheet__random-btn" disabled>
          Surprise me
        </button>
      </div>

      <p className="panel__note sheet__random-note">
        One tap will fly you to a story from somewhere in the world. Until then, tap a pin or a
        headline on the map to read it here.
      </p>
    </div>
  );
}
