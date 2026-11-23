// The error line and the Save and Cancel buttons at the bottom of a Profile section's edit form
function ProfileFormButtons({ error, saving, onCancel }) {
  return (
    <>
      {error !== '' && <p className="error">{error}</p>}
      <div className="button-pair">
        <button type="submit" className="small-button small-button-solid" disabled={saving}>
          Save
        </button>
        {onCancel && (
          <button type="button" className="small-button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </>
  )
}

export default ProfileFormButtons
