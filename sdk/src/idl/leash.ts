/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/leash.json`.
 */
export type Leash = {
  "address": "9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9",
  "metadata": {
    "name": "leash",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "USDC vault an AI agent can spend from, only within on-chain rules"
  },
  "instructions": [
    {
      "name": "addMerchant",
      "docs": [
        "Owner allowlists a merchant wallet."
      ],
      "discriminator": [
        198,
        82,
        166,
        156,
        165,
        93,
        203,
        72
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault"
        },
        {
          "name": "merchant"
        },
        {
          "name": "merchantEntry",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  114,
                  99,
                  104,
                  97,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "merchant"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "agentPay",
      "docs": [
        "Agent pays a merchant, or requests approval if the amount is above the threshold."
      ],
      "discriminator": [
        191,
        210,
        112,
        56,
        82,
        215,
        140,
        233
      ],
      "accounts": [
        {
          "name": "agent",
          "docs": [
            "The agent. `mut` because it pays rent if a `PendingPayment` is created."
          ],
          "writable": true,
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true
        },
        {
          "name": "merchant",
          "docs": [
            "the token account that receives the payment (4)."
          ]
        },
        {
          "name": "merchantEntry",
          "docs": [
            "Whether the entry actually exists is checked in the handler (step 9), so an unknown",
            "merchant fails with the clear `MerchantNotAllowed` error."
          ],
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  114,
                  99,
                  104,
                  97,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "merchant"
              }
            ]
          }
        },
        {
          "name": "mint",
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vaultTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "merchantTokenAccount",
          "writable": true
        },
        {
          "name": "pendingPayment",
          "docs": [
            "Only passed when the payment needs approval (step 12). Anchor creates it at",
            "`[\"pending\", vault, next_payment_id]`, paid for by the agent."
          ],
          "writable": true,
          "optional": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  101,
                  110,
                  100,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "vault.nextPaymentId",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "memo",
          "type": "string"
        }
      ]
    },
    {
      "name": "approvePayment",
      "docs": [
        "Owner approves (and executes) a pending payment."
      ],
      "discriminator": [
        21,
        123,
        195,
        139,
        107,
        141,
        34,
        187
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "pendingPayment"
          ]
        },
        {
          "name": "agent",
          "docs": [
            "the vault's agent."
          ],
          "writable": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "pendingPayment",
          "writable": true
        },
        {
          "name": "mint",
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vaultTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "merchantTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "deposit",
      "docs": [
        "Anyone tops up the vault."
      ],
      "discriminator": [
        242,
        35,
        198,
        137,
        82,
        225,
        242,
        182
      ],
      "accounts": [
        {
          "name": "depositor",
          "signer": true
        },
        {
          "name": "vault"
        },
        {
          "name": "mint",
          "relations": [
            "vault"
          ]
        },
        {
          "name": "depositorTokenAccount",
          "writable": true
        },
        {
          "name": "vaultTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "expirePayment",
      "docs": [
        "Anyone closes a pending payment that waited too long for the owner. Nothing is paid."
      ],
      "discriminator": [
        126,
        8,
        196,
        237,
        93,
        5,
        212,
        173
      ],
      "accounts": [
        {
          "name": "vault",
          "relations": [
            "pendingPayment"
          ]
        },
        {
          "name": "agent",
          "docs": [
            "the vault's agent."
          ],
          "writable": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "pendingPayment",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "initializeVault",
      "docs": [
        "Owner creates the vault, its token account, and the initial policy."
      ],
      "discriminator": [
        48,
        191,
        163,
        44,
        71,
        129,
        63,
        164
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "agent"
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              }
            ]
          }
        },
        {
          "name": "mint",
          "docs": [
            "The token the vault will hold (devnet USDC)."
          ]
        },
        {
          "name": "vaultTokenAccount",
          "docs": [
            "The vault's token account: the vault PDA's ATA for `mint`. Only the vault PDA",
            "(and therefore only this program) can move tokens out of it.",
            "",
            "`init_if_needed`, not `init`: anyone can compute this address and create the ATA",
            "first. With plain `init`, that would make `initialize_vault` fail forever for this",
            "owner (one vault per owner). Reusing it is safe: only the associated token program can",
            "create an account at this address, always with the vault as owner and this mint."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "perTxCap",
          "type": "u64"
        },
        {
          "name": "dailyCap",
          "type": "u64"
        },
        {
          "name": "approvalThreshold",
          "type": "u64"
        }
      ]
    },
    {
      "name": "pause",
      "docs": [
        "Owner turns the kill switch on: every `agent_pay` fails until `unpause`."
      ],
      "discriminator": [
        211,
        22,
        221,
        251,
        74,
        121,
        193,
        47
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "rejectPayment",
      "docs": [
        "Owner rejects a pending payment."
      ],
      "discriminator": [
        199,
        215,
        82,
        136,
        197,
        236,
        68,
        26
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "relations": [
            "pendingPayment"
          ]
        },
        {
          "name": "agent",
          "docs": [
            "the vault's agent."
          ],
          "writable": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "pendingPayment",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "removeMerchant",
      "docs": [
        "Owner removes a merchant from the allowlist."
      ],
      "discriminator": [
        55,
        213,
        255,
        172,
        106,
        179,
        207,
        38
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault"
        },
        {
          "name": "merchant"
        },
        {
          "name": "merchantEntry",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  114,
                  99,
                  104,
                  97,
                  110,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "merchant"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "setAgent",
      "docs": [
        "Owner replaces the agent key (e.g. after it leaked). The old key loses all access."
      ],
      "discriminator": [
        154,
        74,
        121,
        91,
        137,
        19,
        101,
        166
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true
        },
        {
          "name": "newAgent"
        }
      ],
      "args": []
    },
    {
      "name": "setPolicy",
      "docs": [
        "Owner replaces the spending limits."
      ],
      "discriminator": [
        40,
        133,
        12,
        157,
        235,
        202,
        2,
        132
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "perTxCap",
          "type": "u64"
        },
        {
          "name": "dailyCap",
          "type": "u64"
        },
        {
          "name": "approvalThreshold",
          "type": "u64"
        }
      ]
    },
    {
      "name": "unpause",
      "docs": [
        "Owner turns the kill switch off."
      ],
      "discriminator": [
        169,
        144,
        4,
        38,
        10,
        141,
        188,
        255
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "withdraw",
      "docs": [
        "Owner takes tokens out of the vault. Works while paused."
      ],
      "discriminator": [
        183,
        18,
        70,
        156,
        148,
        109,
        161,
        34
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault"
        },
        {
          "name": "mint",
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vaultTokenAccount",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "ownerTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "merchantEntry",
      "discriminator": [
        180,
        126,
        59,
        152,
        22,
        58,
        142,
        235
      ]
    },
    {
      "name": "pendingPayment",
      "discriminator": [
        150,
        214,
        92,
        78,
        38,
        231,
        206,
        14
      ]
    },
    {
      "name": "vault",
      "discriminator": [
        211,
        8,
        232,
        43,
        2,
        152,
        117,
        119
      ]
    }
  ],
  "events": [
    {
      "name": "agentChanged",
      "discriminator": [
        248,
        6,
        169,
        87,
        197,
        255,
        16,
        191
      ]
    },
    {
      "name": "deposited",
      "discriminator": [
        111,
        141,
        26,
        45,
        161,
        35,
        100,
        57
      ]
    },
    {
      "name": "merchantAdded",
      "discriminator": [
        16,
        98,
        130,
        52,
        170,
        222,
        81,
        51
      ]
    },
    {
      "name": "merchantRemoved",
      "discriminator": [
        72,
        118,
        195,
        23,
        129,
        76,
        18,
        216
      ]
    },
    {
      "name": "pauseChanged",
      "discriminator": [
        238,
        188,
        213,
        78,
        134,
        209,
        178,
        218
      ]
    },
    {
      "name": "paymentApproved",
      "discriminator": [
        198,
        137,
        113,
        99,
        77,
        210,
        108,
        36
      ]
    },
    {
      "name": "paymentExecuted",
      "discriminator": [
        153,
        165,
        141,
        18,
        246,
        20,
        204,
        227
      ]
    },
    {
      "name": "paymentExpired",
      "discriminator": [
        9,
        104,
        68,
        241,
        143,
        66,
        57,
        210
      ]
    },
    {
      "name": "paymentPending",
      "discriminator": [
        51,
        228,
        157,
        113,
        223,
        197,
        169,
        9
      ]
    },
    {
      "name": "paymentRejected",
      "discriminator": [
        159,
        119,
        12,
        214,
        127,
        192,
        101,
        16
      ]
    },
    {
      "name": "policyUpdated",
      "discriminator": [
        225,
        112,
        112,
        67,
        95,
        236,
        245,
        161
      ]
    },
    {
      "name": "vaultInitialized",
      "discriminator": [
        180,
        43,
        207,
        2,
        18,
        71,
        3,
        75
      ]
    },
    {
      "name": "withdrawn",
      "discriminator": [
        20,
        89,
        223,
        198,
        194,
        124,
        219,
        13
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "notOwner",
      "msg": "Only the vault owner can do this"
    },
    {
      "code": 6001,
      "name": "notAgent",
      "msg": "Only the vault's agent can do this"
    },
    {
      "code": 6002,
      "name": "vaultPaused",
      "msg": "The vault is paused"
    },
    {
      "code": 6003,
      "name": "invalidAmount",
      "msg": "Amount must be greater than zero"
    },
    {
      "code": 6004,
      "name": "memoTooLong",
      "msg": "Memo is too long"
    },
    {
      "code": 6005,
      "name": "merchantNotAllowed",
      "msg": "Merchant is not on the allowlist"
    },
    {
      "code": 6006,
      "name": "exceedsPerTxCap",
      "msg": "Amount is above the per-transaction cap"
    },
    {
      "code": 6007,
      "name": "exceedsDailyCap",
      "msg": "Payment would exceed the daily cap"
    },
    {
      "code": 6008,
      "name": "invalidPolicy",
      "msg": "Invalid policy: caps must be > 0 and per_tx_cap <= daily_cap"
    },
    {
      "code": 6009,
      "name": "invalidAgent",
      "msg": "The agent must be a different key than the owner"
    },
    {
      "code": 6010,
      "name": "wrongMint",
      "msg": "Mint does not match the vault's mint"
    },
    {
      "code": 6011,
      "name": "pendingAccountRequired",
      "msg": "This payment needs owner approval: pass a pending_payment account"
    },
    {
      "code": 6012,
      "name": "unexpectedPendingAccount",
      "msg": "This payment does not need approval: do not pass a pending_payment account"
    },
    {
      "code": 6013,
      "name": "pendingVaultMismatch",
      "msg": "Pending payment belongs to a different vault"
    },
    {
      "code": 6014,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6015,
      "name": "paymentExpired",
      "msg": "This payment waited too long for approval and has expired"
    },
    {
      "code": 6016,
      "name": "paymentNotExpired",
      "msg": "This payment has not expired yet"
    }
  ],
  "types": [
    {
      "name": "agentChanged",
      "docs": [
        "The owner replaced the agent key (`set_agent`)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "oldAgent",
            "type": "pubkey"
          },
          {
            "name": "newAgent",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "deposited",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "depositor",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "merchantAdded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "merchantEntry",
      "docs": [
        "One allowlisted merchant. The account existing *is* the permission.",
        "PDA seeds: `[\"merchant\", vault, merchant]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "merchant",
            "docs": [
              "The merchant's wallet. Payments go to a token account owned by this wallet."
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "merchantRemoved",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "pauseChanged",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paused",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "paymentApproved",
      "docs": [
        "The owner approved a pending payment and the merchant was paid."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paymentId",
            "type": "u64"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "memo",
            "type": "string"
          },
          {
            "name": "spentToday",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "paymentExecuted",
      "docs": [
        "The agent paid a merchant directly (amount was at or below the approval threshold)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "memo",
            "type": "string"
          },
          {
            "name": "spentToday",
            "docs": [
              "Total paid out today, including this payment."
            ],
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "paymentExpired",
      "docs": [
        "A pending payment waited too long and was closed by `expire_payment`. Nothing was paid."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paymentId",
            "type": "u64"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "paymentPending",
      "docs": [
        "The agent asked for a payment above the approval threshold. Nothing was paid yet."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paymentId",
            "type": "u64"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "memo",
            "type": "string"
          }
        ]
      }
    },
    {
      "name": "paymentRejected",
      "docs": [
        "The owner rejected a pending payment. Nothing was paid."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paymentId",
            "type": "u64"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "pendingPayment",
      "docs": [
        "A payment above the approval threshold, waiting for the owner to approve or reject it.",
        "PDA seeds: `[\"pending\", vault, payment_id (u64 little-endian)]`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "paymentId",
            "type": "u64"
          },
          {
            "name": "merchant",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "memo",
            "docs": [
              "Order id or reason supplied by the agent."
            ],
            "type": "string"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "policyUpdated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "perTxCap",
            "type": "u64"
          },
          {
            "name": "dailyCap",
            "type": "u64"
          },
          {
            "name": "approvalThreshold",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "vault",
      "docs": [
        "The vault: who controls it, the spending rules, and today's spend counter.",
        "PDA seeds: `[\"vault\", owner]`. Its token account is the vault PDA's ATA for `mint`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "docs": [
              "Full control: policy, allowlist, approvals, pause, withdraw."
            ],
            "type": "pubkey"
          },
          {
            "name": "agent",
            "docs": [
              "The only key allowed to call `agent_pay`."
            ],
            "type": "pubkey"
          },
          {
            "name": "mint",
            "docs": [
              "The token this vault holds (devnet USDC)."
            ],
            "type": "pubkey"
          },
          {
            "name": "perTxCap",
            "docs": [
              "Max amount of a single payment."
            ],
            "type": "u64"
          },
          {
            "name": "dailyCap",
            "docs": [
              "Max total paid to merchants per unix day."
            ],
            "type": "u64"
          },
          {
            "name": "approvalThreshold",
            "docs": [
              "Payments strictly above this amount wait for owner approval."
            ],
            "type": "u64"
          },
          {
            "name": "paused",
            "docs": [
              "Kill switch: while true, `agent_pay` always fails."
            ],
            "type": "bool"
          },
          {
            "name": "currentDay",
            "docs": [
              "The unix day (`unix_timestamp / 86400`) that `spent_today` refers to."
            ],
            "type": "i64"
          },
          {
            "name": "spentToday",
            "docs": [
              "Amount paid to merchants during `current_day`."
            ],
            "type": "u64"
          },
          {
            "name": "nextPaymentId",
            "docs": [
              "Id of the next `PendingPayment`. Part of that account's PDA seeds."
            ],
            "type": "u64"
          },
          {
            "name": "bump",
            "docs": [
              "PDA bump, needed when the vault signs token transfers."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "vaultInitialized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "perTxCap",
            "type": "u64"
          },
          {
            "name": "dailyCap",
            "type": "u64"
          },
          {
            "name": "approvalThreshold",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "withdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    }
  ]
};
