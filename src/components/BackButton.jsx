import { useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'

// The round Back button. It goes to the page the user came from.
function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()

  function handleBack() {
    // location.key is 'default' on the first page opened in a tab,
    // so there is no earlier page to go back to
    if (location.key === 'default') {
      navigate('/')
    } else {
      navigate(-1)
    }
  }

  return (
    <button className="round-button" onClick={handleBack} aria-label="Back">
      <Icon name="back" size={20} />
    </button>
  )
}

export default BackButton
