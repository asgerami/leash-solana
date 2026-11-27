// Connects Anchor to the phone's wallet app through Mobile Wallet Adapter.
//
// Anchor normally asks the wallet to *sign* a transaction and then sends it itself. In the
// Mobile Wallet Adapter 2.0 spec, "sign and send" is the one method every wallet must support
// (sign-only is optional), so here the wallet app signs AND sends, and we wait for the result.

import { AnchorProvider } from "@anchor-lang/core";
import { LeashTransactionError } from "@leash/sdk";
import {
  Connection,
  PublicKey,
  Signer,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";

/** Asks the wallet app to sign and send; returns the transaction signature. */
export type SignAndSend = (
  tx: Transaction,
  minContextSlot: number
) => Promise<string>;

export class MobileWalletAnchorProvider extends AnchorProvider {
  constructor(
    connection: Connection,
    owner: PublicKey,
    private readonly signAndSend: SignAndSend
  ) {
    super(
      connection,
      {
        publicKey: owner,
        // Never called: every transaction goes through sendAndConfirm below.
        signTransaction: () => Promise.reject(new Error("Use sendAndConfirm")),
        signAllTransactions: () =>
          Promise.reject(new Error("Use sendAndConfirm")),
      },
      { commitment: "confirmed" }
    );
  }

  /** Used by every Anchor `.rpc()` call in @leash/sdk. */
  async sendAndConfirm(
    tx: Transaction | VersionedTransaction,
    signers: Signer[] = []
  ): Promise<string> {
    if (tx instanceof VersionedTransaction) {
      throw new Error("Leash only builds legacy transactions");
    }
    // A "finalized" blockhash: the wallet sends through its own RPC node and may check the
    // transaction against finalized state (the Fake Wallet does), where a newer "confirmed"
    // blockhash is still unknown ("Blockhash not found"). It stays valid for about a minute.
    const { context, value: blockhash } =
      await this.connection.getLatestBlockhashAndContext("finalized");
    tx.feePayer = this.wallet.publicKey;
    tx.recentBlockhash = blockhash.blockhash;
    for (const signer of signers) tx.partialSign(signer);

    // Opens the wallet app; the owner approves there.
    const signature = await this.signAndSend(tx, context.slot);

    const { value } = await this.connection.confirmTransaction(
      { signature, ...blockhash },
      "confirmed"
    );
    if (value.err) throw new LeashTransactionError(signature, value.err);
    return signature;
  }
}
