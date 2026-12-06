/**
 * Change stream watcher — the live "price drop" nerve center.
 * Watches the listings collection; every update that lowers currentPrice
 * is broadcast over Socket.IO so buyer UIs update in real time.
 * Also surfaces new listings and reservation status flips.
 */
export async function watchListings(io, connection) {
  // fullDocumentBeforeChange needs pre/post images enabled on the collection.
  try {
    await connection.db.command({
      collMod: 'listings',
      changeStreamPreAndPostImages: { enabled: true },
    });
  } catch {
    console.warn('could not enable pre/post images (needs admin rights) — continuing');
  }

  const pipeline = [
    {
      $match: {
        $or: [
          { operationType: 'insert' },
          { operationType: 'update' },
          { operationType: 'delete' },
        ],
      },
    },
  ];

  const stream = connection.collection('listings').watch(pipeline, { fullDocument: 'updateLookup' });

  stream.on('change', (change) => {
    if (change.operationType === 'update') {
      const before = change.fullDocumentBeforeChange?.currentPrice;
      const after = change.fullDocument?.currentPrice;
      const statusChanged = change.fullDocumentBeforeChange?.status !== change.fullDocument?.status;
      if (before !== undefined && after !== undefined && after < before) {
        io.emit('price_drop', {
          listingId: change.documentKey._id,
          title: change.fullDocument.title,
          oldPrice: before,
          newPrice: after,
          expiresAt: change.fullDocument.expireAt,
        });
      }
      if (statusChanged) {
        io.emit('listing_status', {
          listingId: change.documentKey._id,
          status: change.fullDocument.status,
        });
      }
    } else if (change.operationType === 'insert') {
      io.emit('listing_new', change.fullDocument);
    } else if (change.operationType === 'delete') {
      io.emit('listing_expired', { listingId: change.documentKey._id });
    }
  });

  stream.on('error', (err) => console.error('change stream error:', err.message));
  console.log('Watching listings collection (change streams active)');
  return stream;
}
