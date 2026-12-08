import type { AppDb } from '../db/client';
import { creatorSnapshots, productSnapshots } from '../db/schema';
import type { SnapshotQueueMessage } from '../env';
import type { TiktokDataProvider } from '../providers/types';

export async function handleSnapshotQueueMessages(
  db: AppDb,
  provider: TiktokDataProvider,
  messages: SnapshotQueueMessage[],
): Promise<{ productsWritten: number; creatorsWritten: number }> {
  let productsWritten = 0;
  let creatorsWritten = 0;

  for (const msg of messages) {
    if (msg.kind === 'PRODUCT_SNAPSHOT_BATCH' && msg.categories) {
      for (const categoryId of msg.categories) {
        const res = await provider.getTopProducts(categoryId, 10);
        for (const item of res.data) {
          await db
            .insert(productSnapshots)
            .values({
              productId: item.productId,
              categoryId: item.categoryId,
              productName: item.name,
              shopName: item.shopName,
              priceVnd: item.priceVnd,
              commissionRate: item.commissionRate,
              revenueEstimate: item.revenueEstimateVnd,
              salesCount: item.salesCount,
              recordedDate: msg.recordedDate,
            })
            .onConflictDoUpdate({
              target: [productSnapshots.productId, productSnapshots.recordedDate],
              set: {
                productName: item.name,
                shopName: item.shopName,
                priceVnd: item.priceVnd,
                commissionRate: item.commissionRate,
                revenueEstimate: item.revenueEstimateVnd,
                salesCount: item.salesCount,
              },
            });
          productsWritten++;
        }
      }
    }

    if (msg.kind === 'MEDIA_KIT_REFRESH_BATCH' && msg.usernames) {
      for (const username of msg.usernames) {
        const res = await provider.getCreatorProfile(username);
        await db
          .insert(creatorSnapshots)
          .values({
            username: res.data.username,
            followers: res.data.followers,
            avgViews: res.data.avgViews30d,
            engagementRate: res.data.engagementRate,
            revenueEstimate: res.data.estimatedMonthlyRevenueVnd,
            recordedDate: msg.recordedDate,
          })
          .onConflictDoUpdate({
            target: [creatorSnapshots.username, creatorSnapshots.recordedDate],
            set: {
              followers: res.data.followers,
              avgViews: res.data.avgViews30d,
              engagementRate: res.data.engagementRate,
              revenueEstimate: res.data.estimatedMonthlyRevenueVnd,
            },
          });
        creatorsWritten++;
      }
    }
  }

  return { productsWritten, creatorsWritten };
}
