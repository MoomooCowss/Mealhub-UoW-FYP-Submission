// The photo of a listing. Listings without a photo get a plain placeholder.
// className decides the size and shape (see "Photos" in style.css).
function ListingPhoto({ listing, className }) {
  if (listing.photo) {
    return <img className={'photo ' + className} src={listing.photo} alt={listing.itemName} />
  }
  return <div className={'photo photo-empty ' + className}>No photo</div>
}

export default ListingPhoto
