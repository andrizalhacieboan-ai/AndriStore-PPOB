import { VipReseller } from './vipReseller.js';

const vip = new VipReseller({
  apiId: process.env.VIP_API_ID ?? 'API_ID_ANDA',
  apiKey: process.env.VIP_API_KEY ?? 'API_KEY_ANDA',
});

async function main(): Promise<void> {
  try {
    // 1. Cek Profile (autocomplete penuh pada profile.data.balance, level, dll.)
    const profile = await vip.getProfile();
    if (profile.result) {
      console.log(`Saldo ${profile.data.username}: Rp${profile.data.balance}`);
    }

    // 2. Prepaid
    const prepaidServices = await vip.prepaidServices({
      filter_status: 'available',
    });
    const prepaidOrder = await vip.prepaidOrder({
      service: 'SHNX25',
      data_no: '087800001233',
    });
    const prepaidStatus = await vip.prepaidStatus({ trxid: 'some1d' });

    // 3. Social Media
    const socialServices = await vip.socialServices({
      filter_status: 'available',
    });
    const socialOrder = await vip.socialOrder({
      service: '1',
      data: 'sample',
      quantity: 100,
    });
    const socialStatus = await vip.socialStatus({ trxid: 'some1d' });

    // 4. Game Feature (Topup, Joki, Nickname, Stok)
    const gameTopup = await vip.gameOrder({
      service: 'ML14-S14',
      data_no: '136216325',
      data_zone: '2685',
    });

    const gameJoki = await vip.gameOrder({
      service: 'MLJOKI-01',
      data_no: 'example@gmail.com',
      data_zone: 'password951',
      additional_data: 'Login|Nickname|Hero|Catatan',
    });

    const nickname = await vip.gameNickname({
      code: 'mobile-legends',
      target: '136216325',
      additional_target: '2685',
    });

    const stock = await vip.gameStock('CODE-1234');
    const gameStatus = await vip.gameStatus({ trxid: 'some1d' });

    console.log({
      prepaidServices: prepaidServices.data.length,
      prepaidOrder: prepaidOrder.data.trxid,
      prepaidStatus: prepaidStatus.data,
      socialServices: socialServices.data.length,
      socialOrder: socialOrder.data.trxid,
      socialStatus: socialStatus.data,
      gameTopup: gameTopup.data.trxid,
      gameJoki: gameJoki.data.additional_data,
      nickname: nickname.data,
      stock: stock.data.stock,
      gameStatus: gameStatus.data,
    });
  } catch (error) {
    console.error('API Error:', error instanceof Error ? error.message : error);
  }
}

void main();
