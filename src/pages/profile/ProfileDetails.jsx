import { getAccount } from '../../data/store'
import AccountFields from '../../components/AccountFields'
import BackButton from '../../components/BackButton'
import ProfileFormButtons from './ProfileFormButtons'
import { useProfileForm } from './profileForm'

// The title of the page, which depends on the role
function getTitle(role) {
  if (role === 'Food Partner') {
    return 'Business details'
  }
  if (role === 'Receiver') {
    return 'Organisation details'
  }
  return 'Your details'
}

// The label of the name row: a Food Partner has a business name and a Family gives its contact person's name
function getNameLabel(role) {
  if (role === 'Food Partner') {
    return 'Business name'
  }
  if (role === 'Family') {
    return 'Contact name'
  }
  return 'Name'
}

// Profile page: the Account's name, Food Partner type and phone, with an Edit button.
// A Family also has its Area here and is shown who it is Vouched for by. The Admin has nothing to edit.
function ProfileDetails({ account }) {
  const edit = useProfileForm(account)
  const isFoodPartner = account.role === 'Food Partner'
  const isFamily = account.role === 'Family'
  // the Admin and a Van Driver have nothing to edit
  const isAdmin = account.role === 'Admin' || account.role === 'Van Driver'

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>{getTitle(account.role)}</h1>
      </div>

      {edit.editing ? (
        <form onSubmit={edit.handleSave}>
          <AccountFields role={account.role} form={edit.form} onChange={edit.changeBox} part="details" />
          <ProfileFormButtons error={edit.error} saving={edit.saving} onCancel={edit.handleCancel} />
        </form>
      ) : (
        <>
          <div className="fact-list">
            <div className="fact-row">
              <span>{getNameLabel(account.role)}</span>
              <strong>{account.name}</strong>
            </div>
            {account.role === 'Van Driver' && (
              <div className="fact-row">
                <span>Van</span>
                <strong>{account.vanNumber ? 'Van ' + account.vanNumber : 'No van yet'}</strong>
              </div>
            )}
            {isFoodPartner && (
              <div className="fact-row">
                <span>Food Partner type</span>
                <strong>{account.foodPartnerType}</strong>
              </div>
            )}
            <div className="fact-row">
              <span>Phone</span>
              <strong>{account.phone}</strong>
            </div>
            {/* a Family's Area is here; a Receiver's is on the Location page */}
            {isFamily && (
              <div className="fact-row">
                <span>Area</span>
                <strong>{account.area}</strong>
              </div>
            )}
          </div>

          {/* a Family is vouched for by the Receiver whose Family code it Registered with */}
          {isFamily && (
            <>
              <h2>Vouched for by</h2>
              <div className="fact-list">
                <div className="fact-row">
                  <span>Receiver</span>
                  <strong>{getAccount(account.vouchedById).name}</strong>
                </div>
                <div className="fact-row">
                  <span>Family code</span>
                  <strong>{account.familyCode}</strong>
                </div>
              </div>
            </>
          )}

          {/* the Admin has no details to edit */}
          {!isAdmin && (
            <div className="button-pair">
              <button className="small-button" onClick={edit.handleEdit}>
                Edit
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default ProfileDetails
